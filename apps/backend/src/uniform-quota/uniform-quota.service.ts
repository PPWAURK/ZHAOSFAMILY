import { Injectable } from '@nestjs/common';
import type { Prisma } from '@prisma/client';

import { toParisMonth } from '../inventory/inventory-dates';
import { PrismaService } from '../prisma/prisma.service';
import {
  DEFAULT_QUOTA_MULTIPLIER,
  OVER_QUOTA_PRICE_FACTOR,
  UNIFORM_SUPPLIER_ID,
} from './uniform-quota.constants';
import {
  buildUsage,
  splitByQuota,
  type PriceableLine,
  type PricedLine,
} from './uniform-quota-math';
import { loadUsage, usageKey } from './uniform-quota-usage';
import type { UniformRules, UniformStoreStatus } from './uniform-quota.types';

export type QuotaOrderContext = {
  supplierId: number;
  restaurantId: number;
  /** Creation date of the order; its Paris year picks the quota. */
  orderDate: Date;
  excludeOrderId?: number;
};

function parisYear(date: Date): number {
  return Number(toParisMonth(date).slice(0, 4));
}

/** Yearly uniform quota of a store, and the pricing of orders against it. */
@Injectable()
export class UniformQuotaService {
  constructor(private readonly prismaService: PrismaService) {}

  async loadRules(
    client: Prisma.TransactionClient = this.prismaService,
  ): Promise<UniformRules> {
    const setting = await client.uniformSetting.findUnique({
      where: { id: 1 },
    });
    const items = await client.uniformItem.findMany({
      include: { products: { select: { productId: true } } },
      orderBy: [{ sortOrder: 'asc' }, { id: 'asc' }],
    });
    return {
      quotaMultiplier: setting?.quotaMultiplier ?? DEFAULT_QUOTA_MULTIPLIER,
      items: items.map((item) => ({
        id: item.id,
        nameZh: item.nameZh,
        nameFr: item.nameFr,
        perPerson: item.perPersonPerYear,
        productIds: item.products.map((p) => p.productId.toString()),
      })),
    };
  }

  async getStoreStatus(
    restaurantId: number,
    date: Date,
    excludeOrderId?: number,
    client: Prisma.TransactionClient = this.prismaService,
  ): Promise<UniformStoreStatus> {
    const year = parisYear(date);
    const rules = await this.loadRules(client);
    const store = await client.uniformStoreHeadcount.findUnique({
      where: { restaurantId },
    });
    const used = await loadUsage(client, {
      productIds: rules.items.flatMap((item) => item.productIds),
      year,
      restaurantId,
      excludeOrderId,
      // An edited order is priced against what came before it, never against
      // later orders, so editing it cannot move their pieces onto it.
      before: excludeOrderId === undefined ? undefined : date,
    });
    const items = rules.items.map((item) => {
      const usedByProduct = new Map(
        item.productIds.map((id) => [
          id,
          used.get(usageKey(restaurantId, id)) ?? 0,
        ]),
      );
      return {
        ...buildUsage(
          item,
          store?.headcount ?? null,
          rules.quotaMultiplier,
          usedByProduct,
        ),
        nameZh: item.nameZh,
        nameFr: item.nameFr,
        productIds: item.productIds,
      };
    });
    return { year, priceFactor: OVER_QUOTA_PRICE_FACTOR, items };
  }

  /**
   * Prices the lines of an order inside its transaction. Must be the first
   * statement there: the store row lock keeps two simultaneous orders from
   * both using the same remaining pieces.
   */
  async priceOrderLines<T extends PriceableLine>(
    tx: Prisma.TransactionClient,
    context: QuotaOrderContext,
    lines: T[],
  ): Promise<PricedLine<T>[]> {
    if (context.supplierId !== UNIFORM_SUPPLIER_ID) return lines;
    await tx.$queryRaw`SELECT id FROM restaurants WHERE id = ${context.restaurantId} FOR UPDATE`;
    const status = await this.getStoreStatus(
      context.restaurantId,
      context.orderDate,
      context.excludeOrderId,
      tx,
    );
    const remaining = new Map<number, number>();
    const itemByProduct = new Map<string, number>();
    for (const item of status.items) {
      if (item.remaining === null) continue;
      remaining.set(item.itemId, item.remaining);
      item.productIds.forEach((id) => itemByProduct.set(id, item.itemId));
    }
    return splitByQuota(lines, remaining, itemByProduct);
  }
}
