import { Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { MOVEMENT_SOURCE } from './inventory-bureau.constants';
import type { AdjustmentResult, PurchaseItem } from './inventory-bureau.types';
import { createParisYearRange } from './inventory-dates';
import { InventoryOfficeCatalogService } from './inventory-office-catalog.service';
import { resolveOccurredAt } from './inventory.service';
import { fixMojibake } from './inventory-text';
import type {
  CreateAdjustmentDto,
  CreatePurchaseDto,
  UpdatePurchaseDto,
} from './dto/office-inventory.dto';

const PURCHASE_INCLUDE = {
  product: { select: { nameCn: true, designationFr: true } },
} as const;

type PurchaseRow = Prisma.InventoryMovementGetPayload<{
  include: typeof PURCHASE_INCLUDE;
}>;

function toPrice(value: number | null | undefined): Prisma.Decimal | null {
  return value === null || value === undefined
    ? null
    : new Prisma.Decimal(value);
}

export function toPurchaseItem(
  row: PurchaseRow,
  handlerName: string | null,
): PurchaseItem {
  const total = row.totalPriceHt;
  return {
    id: row.id.toString(),
    productId: row.productId.toString(),
    productNameCn: fixMojibake(row.product.nameCn),
    productDesignationFr: fixMojibake(row.product.designationFr),
    date: row.occurredAt.toISOString(),
    quantity: row.delta,
    totalPriceHt: total ? total.toFixed(2) : null,
    unitPriceHt:
      total && row.delta > 0 ? total.dividedBy(row.delta).toFixed(2) : null,
    note: fixMojibake(row.reason),
    handlerName,
  };
}

/** Purchases (进货) and stocktake adjustments (盘点) of the office inventory. */
@Injectable()
export class InventoryPurchasesService {
  constructor(
    private readonly prismaService: PrismaService,
    private readonly catalog: InventoryOfficeCatalogService,
  ) {}

  async list(
    supplierId: number,
    year: number,
    productId?: number,
  ): Promise<PurchaseItem[]> {
    this.catalog.assertOfficeSupplier(supplierId);
    const range = createParisYearRange(year);
    const rows = await this.prismaService.inventoryMovement.findMany({
      where: {
        source: MOVEMENT_SOURCE.purchase,
        occurredAt: { gte: range.gte, lt: range.lt },
        product: { supplierId },
        ...(productId !== undefined ? { productId: BigInt(productId) } : {}),
      },
      include: PURCHASE_INCLUDE,
      orderBy: [{ occurredAt: 'desc' }, { id: 'desc' }],
    });
    const names = await this.userNames(rows.map((r) => r.userId));
    return rows.map((r) =>
      toPurchaseItem(
        r,
        r.userId !== null ? (names.get(r.userId) ?? null) : null,
      ),
    );
  }

  async create(dto: CreatePurchaseDto, userId: number): Promise<PurchaseItem> {
    await this.catalog.assertOfficeProducts([String(dto.productId)]);
    const row = await this.prismaService.inventoryMovement.create({
      data: {
        productId: BigInt(dto.productId),
        delta: dto.quantity,
        source: MOVEMENT_SOURCE.purchase,
        occurredAt: resolveOccurredAt(dto.occurredOn),
        totalPriceHt: toPrice(dto.totalPriceHt),
        reason: dto.note?.trim() || null,
        userId,
      },
      include: PURCHASE_INCLUDE,
    });
    return toPurchaseItem(row, await this.userName(userId));
  }

  async update(
    id: string,
    dto: UpdatePurchaseDto,
    userId: number,
  ): Promise<PurchaseItem> {
    await this.findPurchase(id);
    const row = await this.prismaService.inventoryMovement.update({
      where: { id: BigInt(id) },
      data: {
        ...(dto.quantity !== undefined ? { delta: dto.quantity } : {}),
        ...(dto.occurredOn !== undefined
          ? { occurredAt: resolveOccurredAt(dto.occurredOn) }
          : {}),
        ...(dto.totalPriceHt !== undefined
          ? { totalPriceHt: toPrice(dto.totalPriceHt) }
          : {}),
        ...(dto.note !== undefined ? { reason: dto.note.trim() || null } : {}),
        userId,
      },
      include: PURCHASE_INCLUDE,
    });
    return toPurchaseItem(row, await this.userName(userId));
  }

  async remove(id: string): Promise<{ success: true; id: string }> {
    await this.findPurchase(id);
    await this.prismaService.inventoryMovement.delete({
      where: { id: BigInt(id) },
    });
    return { success: true, id };
  }

  /** Books the difference between the counted and the recorded stock. */
  async adjust(
    dto: CreateAdjustmentDto,
    userId: number,
  ): Promise<AdjustmentResult> {
    const productId = String(dto.productId);
    await this.catalog.assertOfficeProducts([productId]);
    const stock = await this.catalog.stockByProduct([productId]);
    const previousStock = stock[productId] ?? 0;
    const delta = dto.countedQuantity - previousStock;
    if (delta !== 0) {
      await this.prismaService.inventoryMovement.create({
        data: {
          productId: BigInt(productId),
          delta,
          source: MOVEMENT_SOURCE.adjustment,
          reason: dto.note?.trim() || 'Stocktake',
          userId,
        },
      });
    }
    return {
      productId,
      previousStock,
      countedQuantity: dto.countedQuantity,
      delta,
    };
  }

  /** Only purchase rows of managed suppliers can be edited here. */
  private async findPurchase(id: string): Promise<void> {
    if (!/^\d+$/.test(id)) throw new NotFoundException('PURCHASE_NOT_FOUND');
    const row = await this.prismaService.inventoryMovement.findUnique({
      where: { id: BigInt(id) },
      select: { source: true, productId: true },
    });
    if (!row || row.source !== MOVEMENT_SOURCE.purchase) {
      throw new NotFoundException('PURCHASE_NOT_FOUND');
    }
    await this.catalog.assertOfficeProducts([row.productId.toString()]);
  }

  private async userName(userId: number): Promise<string | null> {
    return (await this.userNames([userId])).get(userId) ?? null;
  }

  private async userNames(
    ids: (number | null)[],
  ): Promise<Map<number, string>> {
    const unique = [...new Set(ids.filter((v): v is number => v !== null))];
    if (unique.length === 0) return new Map();
    const users = await this.prismaService.user.findMany({
      where: { id: { in: unique } },
      select: { id: true, name: true },
    });
    return new Map(users.map((u) => [u.id, u.name]));
  }
}
