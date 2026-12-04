import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import type {
  CreateMarketingItemDto,
  MarketingAdFeeInputDto,
  MarketingQuantityInputDto,
  PriceMode,
  SaveMarketingCellsDto,
  UpdateMarketingItemDto,
} from './dto/marketing.dto';
import type {
  MarketingItemView,
  MarketingMonthResult,
  MarketingYearResult,
} from './inventory-marketing.types';
import { foldMarketingYear } from './inventory-marketing-year';
import { InventoryOfficeCatalogService } from './inventory-office-catalog.service';

const WITH_QUANTITIES = {
  quantities: { select: { restaurantId: true, quantity: true } },
} as const;

type ItemRow = Prisma.MarketingItemGetPayload<{
  include: typeof WITH_QUANTITIES;
}>;

function toItemView(row: ItemRow): MarketingItemView {
  return {
    id: row.id,
    month: row.month,
    name: row.name,
    priceMode: row.priceMode as PriceMode,
    price: row.price === null ? null : Number(row.price),
    quantities: Object.fromEntries(
      row.quantities.map((q) => [q.restaurantId, q.quantity]),
    ),
  };
}

/** Maps the two expected Prisma failures to API errors; rethrows the rest. */
function toItemError(error: unknown): unknown {
  if (!(error instanceof Prisma.PrismaClientKnownRequestError)) return error;
  if (error.code === 'P2002') {
    return new BadRequestException('MARKETING_ITEM_EXISTS');
  }
  if (error.code === 'P2025') {
    return new NotFoundException('MARKETING_ITEM_NOT_FOUND');
  }
  return error;
}

/** Marketing expenses of a month (lower half of the Excel monthly sheets). */
@Injectable()
export class InventoryMarketingService {
  constructor(
    private readonly prismaService: PrismaService,
    private readonly catalog: InventoryOfficeCatalogService,
  ) {}

  async getMonth(month: string): Promise<MarketingMonthResult> {
    const [stores, items, fees] = await Promise.all([
      this.catalog.listStores(),
      this.prismaService.marketingItem.findMany({
        where: { month },
        include: WITH_QUANTITIES,
        orderBy: { id: 'asc' },
      }),
      this.prismaService.marketingAdFee.findMany({ where: { month } }),
    ]);
    return {
      month,
      stores,
      items: items.map(toItemView),
      adFees: Object.fromEntries(
        fees.map((f) => [f.restaurantId, Number(f.amount)]),
      ),
    };
  }

  /** Items and advertising fees of a whole year, for the annual summary. */
  async getYear(year: number): Promise<MarketingYearResult> {
    const prefix = `${year}-`;
    const [items, fees] = await Promise.all([
      this.prismaService.marketingItem.findMany({
        where: { month: { startsWith: prefix } },
        include: {
          quantities: { select: { restaurantId: true, quantity: true } },
        },
        orderBy: [{ month: 'asc' }, { id: 'asc' }],
      }),
      this.prismaService.marketingAdFee.findMany({
        where: { month: { startsWith: prefix } },
      }),
    ]);
    const adFees: Record<number, number> = {};
    for (const fee of fees) {
      adFees[fee.restaurantId] =
        (adFees[fee.restaurantId] ?? 0) + Number(fee.amount);
    }
    return {
      year,
      items: foldMarketingYear(
        items.map((i) => ({
          name: i.name,
          priceMode: i.priceMode,
          price: i.price === null ? null : Number(i.price),
          quantities: i.quantities,
        })),
      ),
      adFees,
    };
  }

  async createItem(dto: CreateMarketingItemDto): Promise<MarketingItemView> {
    try {
      const row = await this.prismaService.marketingItem.create({
        data: { month: dto.month, name: dto.name.trim() },
        include: WITH_QUANTITIES,
      });
      return toItemView(row);
    } catch (error: unknown) {
      throw toItemError(error);
    }
  }

  async updateItem(
    id: number,
    dto: UpdateMarketingItemDto,
  ): Promise<MarketingItemView> {
    const data: Prisma.MarketingItemUpdateInput = {
      ...(dto.name === undefined ? {} : { name: dto.name.trim() }),
      ...(dto.priceMode === undefined ? {} : { priceMode: dto.priceMode }),
      ...(dto.price === undefined ? {} : { price: dto.price }),
    };
    try {
      const row = await this.prismaService.marketingItem.update({
        where: { id },
        data,
        include: WITH_QUANTITIES,
      });
      return toItemView(row);
    } catch (error: unknown) {
      throw toItemError(error);
    }
  }

  async removeItem(id: number): Promise<{ success: true; id: number }> {
    try {
      await this.prismaService.marketingItem.delete({ where: { id } });
      return { success: true, id };
    } catch (error: unknown) {
      throw toItemError(error);
    }
  }

  /** Sets grid cells (absolute, idempotent) in one transaction. */
  async saveCells(dto: SaveMarketingCellsDto): Promise<{ success: true }> {
    await this.assertReferences(dto);
    await this.prismaService.$transaction(async (tx) => {
      for (const cell of dto.quantities) await this.writeQuantity(tx, cell);
      for (const fee of dto.adFees) await this.writeAdFee(tx, fee);
    });
    return { success: true };
  }

  private async assertReferences(dto: SaveMarketingCellsDto): Promise<void> {
    const stores = [...dto.quantities, ...dto.adFees].map(
      (c) => c.restaurantId,
    );
    if (stores.length > 0) await this.catalog.assertStoresExist(stores);
    const itemIds = [...new Set(dto.quantities.map((c) => c.itemId))];
    if (itemIds.length === 0) return;
    const found = await this.prismaService.marketingItem.count({
      where: { id: { in: itemIds } },
    });
    if (found !== itemIds.length) {
      throw new NotFoundException('MARKETING_ITEM_NOT_FOUND');
    }
  }

  private async writeQuantity(
    tx: Prisma.TransactionClient,
    { itemId, restaurantId, quantity }: MarketingQuantityInputDto,
  ): Promise<void> {
    if (quantity === 0) {
      await tx.marketingQuantity.deleteMany({
        where: { itemId, restaurantId },
      });
      return;
    }
    await tx.marketingQuantity.upsert({
      where: { itemId_restaurantId: { itemId, restaurantId } },
      update: { quantity },
      create: { itemId, restaurantId, quantity },
    });
  }

  private async writeAdFee(
    tx: Prisma.TransactionClient,
    { month, restaurantId, amount }: MarketingAdFeeInputDto,
  ): Promise<void> {
    if (amount === 0) {
      await tx.marketingAdFee.deleteMany({ where: { month, restaurantId } });
      return;
    }
    await tx.marketingAdFee.upsert({
      where: { month_restaurantId: { month, restaurantId } },
      update: { amount },
      create: { month, restaurantId, amount },
    });
  }
}
