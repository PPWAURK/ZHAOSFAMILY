import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { MOVEMENT_SOURCE, ORDER_SOURCES } from './inventory-bureau.constants';
import type {
  OfficeProduct,
  OverviewLine,
  OverviewResult,
} from './inventory-bureau.types';
import { createParisYearRange, type YearRange } from './inventory-dates';
import { InventoryOfficeCatalogService } from './inventory-office-catalog.service';

type Totals = {
  opening: number;
  purchased: number;
  withdrawn: number;
  adjustment: number;
};

type SourceSum = { productId: bigint; source: string; delta: number };

const EMPTY_TOTALS: Totals = {
  opening: 0,
  purchased: 0,
  withdrawn: 0,
  adjustment: 0,
};

/**
 * Adds one in-year movement sum to a product's totals.
 * remaining = opening + purchased - withdrawn + adjustment.
 */
export function accumulateTotals(totals: Totals, row: SourceSum): Totals {
  const { source, delta } = row;
  if (source === MOVEMENT_SOURCE.opening) {
    return { ...totals, opening: totals.opening + delta };
  }
  if (source === MOVEMENT_SOURCE.purchase) {
    return { ...totals, purchased: totals.purchased + delta };
  }
  if (source === MOVEMENT_SOURCE.adjustment) {
    return { ...totals, adjustment: totals.adjustment + delta };
  }
  if (source === MOVEMENT_SOURCE.manual && delta > 0) {
    return { ...totals, purchased: totals.purchased + delta };
  }
  // Orders, monthly cells and manual outbound movements.
  return { ...totals, withdrawn: totals.withdrawn - delta };
}

function unitPrice(totalPriceHt: { toNumber(): number }, qty: number): string {
  return (totalPriceHt.toNumber() / qty).toFixed(2);
}

@Injectable()
export class InventoryOverviewService {
  constructor(
    private readonly prismaService: PrismaService,
    private readonly catalog: InventoryOfficeCatalogService,
  ) {}

  async getOverview(supplierId: number, year: number): Promise<OverviewResult> {
    const range = createParisYearRange(year);
    const products = await this.catalog.listProducts(supplierId);
    const ids = products.map((p) => p.id);
    if (ids.length === 0) return { supplierId, year, lines: [] };

    const [carried, inYear, stock, prices] = await Promise.all([
      this.sumBefore(ids, range),
      this.sumInYear(ids, range),
      this.catalog.stockByProduct(ids),
      this.lastUnitPrices(ids),
    ]);

    const totalsByProduct = new Map<string, Totals>();
    for (const row of inYear) {
      const key = row.productId.toString();
      const current = totalsByProduct.get(key) ?? EMPTY_TOTALS;
      totalsByProduct.set(key, accumulateTotals(current, row));
    }

    const lines = products.map((product) =>
      this.toLine(product, {
        carried: carried.get(product.id) ?? 0,
        totals: totalsByProduct.get(product.id) ?? EMPTY_TOTALS,
        stock: stock[product.id] ?? 0,
        lastUnitPriceHt: prices.get(product.id) ?? null,
      }),
    );
    return { supplierId, year, lines };
  }

  private toLine(
    product: OfficeProduct,
    parts: {
      carried: number;
      totals: Totals;
      stock: number;
      lastUnitPriceHt: string | null;
    },
  ): OverviewLine {
    const { totals } = parts;
    const opening = parts.carried + totals.opening;
    return {
      ...product,
      opening,
      purchased: totals.purchased,
      withdrawn: totals.withdrawn,
      adjustment: totals.adjustment,
      remaining:
        opening + totals.purchased - totals.withdrawn + totals.adjustment,
      stock: parts.stock,
      lastUnitPriceHt: parts.lastUnitPriceHt,
    };
  }

  private async sumBefore(
    ids: string[],
    range: YearRange,
  ): Promise<Map<string, number>> {
    const rows = await this.prismaService.inventoryMovement.groupBy({
      by: ['productId'],
      where: {
        productId: { in: ids.map((id) => BigInt(id)) },
        occurredAt: { lt: range.gte },
      },
      _sum: { delta: true },
    });
    return new Map(
      rows.map((r) => [r.productId.toString(), r._sum.delta ?? 0]),
    );
  }

  /** In-year sums by source; manual movements split by sign. */
  private async sumInYear(
    ids: string[],
    range: YearRange,
  ): Promise<SourceSum[]> {
    const productIds = ids.map((id) => BigInt(id));
    const where = {
      productId: { in: productIds },
      occurredAt: { gte: range.gte, lt: range.lt },
    };
    const [bySource, manualIn, manualOut] = await Promise.all([
      this.prismaService.inventoryMovement.groupBy({
        by: ['productId', 'source'],
        where: { ...where, source: { not: MOVEMENT_SOURCE.manual } },
        _sum: { delta: true },
      }),
      this.groupManual(where, { gt: 0 }),
      this.groupManual(where, { lt: 0 }),
    ]);
    return [
      ...bySource.map((r) => ({
        productId: r.productId,
        source: ORDER_SOURCES.includes(r.source)
          ? MOVEMENT_SOURCE.order
          : r.source,
        delta: r._sum.delta ?? 0,
      })),
      ...manualIn,
      ...manualOut,
    ];
  }

  private async groupManual(
    where: Record<string, unknown>,
    delta: { gt: number } | { lt: number },
  ): Promise<SourceSum[]> {
    const rows = await this.prismaService.inventoryMovement.groupBy({
      by: ['productId'],
      where: { ...where, source: MOVEMENT_SOURCE.manual, delta },
      _sum: { delta: true },
    });
    return rows.map((r) => ({
      productId: r.productId,
      source: MOVEMENT_SOURCE.manual,
      delta: r._sum.delta ?? 0,
    }));
  }

  private async lastUnitPrices(ids: string[]): Promise<Map<string, string>> {
    const rows = await this.prismaService.inventoryMovement.findMany({
      where: {
        productId: { in: ids.map((id) => BigInt(id)) },
        source: MOVEMENT_SOURCE.purchase,
        totalPriceHt: { not: null },
        delta: { gt: 0 },
      },
      select: { productId: true, delta: true, totalPriceHt: true },
      orderBy: [{ occurredAt: 'desc' }, { id: 'desc' }],
      distinct: ['productId'],
    });
    const prices = new Map<string, string>();
    for (const row of rows) {
      if (row.totalPriceHt) {
        prices.set(
          row.productId.toString(),
          unitPrice(row.totalPriceHt, row.delta),
        );
      }
    }
    return prices;
  }
}
