import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';

import { fixMojibake } from '../inventory/inventory-text';
import { PrismaService } from '../prisma/prisma.service';
import type {
  SaveUniformHeadcountDto,
  SaveUniformRulesDto,
} from './dto/uniform-quota.dto';
import {
  OVER_QUOTA_PRICE_FACTOR,
  UNIFORM_SUPPLIER_ID,
} from './uniform-quota.constants';
import { buildUsage } from './uniform-quota-math';
import { loadUsage, usageKey } from './uniform-quota-usage';
import { UniformQuotaService } from './uniform-quota.service';
import type {
  UniformOverview,
  UniformProduct,
  UniformRules,
  UniformStoreRow,
} from './uniform-quota.types';

/** Office side of the uniform quotas: rules, headcounts and store usage. */
@Injectable()
export class UniformQuotaAdminService {
  constructor(
    private readonly prismaService: PrismaService,
    private readonly quotaService: UniformQuotaService,
  ) {}

  async getOverview(year: number): Promise<UniformOverview> {
    const rules = await this.quotaService.loadRules();
    const [products, stores] = await Promise.all([
      this.listProducts(),
      this.listStoreRows(rules, year),
    ]);
    return {
      ...rules,
      year,
      priceFactor: OVER_QUOTA_PRICE_FACTOR,
      products,
      stores,
    };
  }

  async saveRules(dto: SaveUniformRulesDto): Promise<{ success: true }> {
    await this.assertRules(dto);
    const itemIds = dto.items.map((item) => item.id);
    const links = dto.items.flatMap((item) =>
      item.productIds.map((id) => ({ itemId: item.id, productId: BigInt(id) })),
    );
    await this.prismaService.$transaction([
      this.prismaService.uniformSetting.upsert({
        where: { id: 1 },
        create: { id: 1, quotaMultiplier: dto.quotaMultiplier },
        update: { quotaMultiplier: dto.quotaMultiplier },
      }),
      ...dto.items.map((item) =>
        this.prismaService.uniformItem.update({
          where: { id: item.id },
          data: { perPersonPerYear: item.perPerson },
        }),
      ),
      this.prismaService.uniformItemProduct.deleteMany({
        where: {
          OR: [
            { itemId: { in: itemIds } },
            { productId: { in: links.map((link) => link.productId) } },
          ],
        },
      }),
      this.prismaService.uniformItemProduct.createMany({ data: links }),
    ]);
    return { success: true };
  }

  async saveHeadcount(
    dto: SaveUniformHeadcountDto,
  ): Promise<{ success: true }> {
    const { restaurantId, headcount } = dto;
    const store = await this.prismaService.restaurant.findUnique({
      where: { id: restaurantId },
      select: { id: true },
    });
    if (!store) throw new NotFoundException('RESTAURANT_NOT_FOUND');
    if (headcount === null) {
      await this.prismaService.uniformStoreHeadcount.deleteMany({
        where: { restaurantId },
      });
    } else {
      await this.prismaService.uniformStoreHeadcount.upsert({
        where: { restaurantId },
        create: { restaurantId, headcount },
        update: { headcount },
      });
    }
    return { success: true };
  }

  private async assertRules(dto: SaveUniformRulesDto): Promise<void> {
    const itemIds = dto.items.map((item) => item.id);
    const productIds = dto.items.flatMap((item) => item.productIds);
    if (new Set(itemIds).size !== itemIds.length) {
      throw new BadRequestException('UNIFORM_ITEM_REPEATED');
    }
    if (new Set(productIds).size !== productIds.length) {
      throw new BadRequestException('UNIFORM_PRODUCT_ASSIGNED_TWICE');
    }
    const [items, products] = await Promise.all([
      this.prismaService.uniformItem.count({ where: { id: { in: itemIds } } }),
      this.prismaService.product.count({
        where: {
          id: { in: productIds.map((id) => BigInt(id)) },
          supplierId: UNIFORM_SUPPLIER_ID,
        },
      }),
    ]);
    if (items !== itemIds.length) {
      throw new NotFoundException('UNIFORM_ITEM_NOT_FOUND');
    }
    if (products !== productIds.length) {
      throw new BadRequestException('UNIFORM_PRODUCT_NOT_ALLOWED');
    }
  }

  private async listProducts(): Promise<UniformProduct[]> {
    const products = await this.prismaService.product.findMany({
      where: { supplierId: UNIFORM_SUPPLIER_ID },
      select: {
        id: true,
        nameCn: true,
        designationFr: true,
        unit: true,
        unitPriceHt: true,
      },
      orderBy: [{ sortOrder: 'asc' }, { id: 'asc' }],
    });
    return products.map((p) => ({
      id: p.id.toString(),
      nameCn: fixMojibake(p.nameCn) ?? '',
      designationFr: fixMojibake(p.designationFr),
      unit: fixMojibake(p.unit),
      unitPriceHt: Number(p.unitPriceHt ?? 0),
    }));
  }

  private async listStoreRows(
    rules: UniformRules,
    year: number,
  ): Promise<UniformStoreRow[]> {
    const stores = await this.prismaService.restaurant.findMany({
      select: { id: true, name: true, uniformHeadcount: true },
      orderBy: [{ storeCode: 'asc' }, { id: 'asc' }],
    });
    const used = await loadUsage(this.prismaService, {
      productIds: rules.items.flatMap((item) => item.productIds),
      year,
    });
    return stores.map((store) => {
      const headcount = store.uniformHeadcount?.headcount ?? null;
      const usage = rules.items.map((item) => {
        const usedByProduct = new Map(
          item.productIds.map((id) => [
            id,
            used.get(usageKey(store.id, id)) ?? 0,
          ]),
        );
        return buildUsage(
          item,
          headcount,
          rules.quotaMultiplier,
          usedByProduct,
        );
      });
      return { restaurantId: store.id, name: store.name, headcount, usage };
    });
  }
}
