import { BadRequestException, Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import {
  MOVEMENT_SOURCE,
  ORDER_SOURCES,
  monthlyCellKey,
} from './inventory-bureau.constants';
import type {
  SavedCellsResult,
  WithdrawalCell,
  WithdrawalsResult,
} from './inventory-bureau.types';
import {
  createParisYearRange,
  monthEntryDate,
  toParisMonth,
} from './inventory-dates';
import { InventoryOfficeCatalogService } from './inventory-office-catalog.service';
import type { WithdrawalCellInputDto } from './dto/office-inventory.dto';

type CellPart = 'platform' | 'manual' | 'extra';

type OutboundRow = {
  productId: bigint;
  restaurantId: number | null;
  source: string;
  delta: number;
  occurredAt: Date;
};

function partOf(row: OutboundRow): CellPart | null {
  if (ORDER_SOURCES.includes(row.source)) return 'platform';
  if (row.source === MOVEMENT_SOURCE.monthly) return 'extra';
  if (row.source === MOVEMENT_SOURCE.manual && row.delta < 0) return 'manual';
  return null;
}

/** Folds outbound movements into store cells (one per product, store, month). */
export function buildCells(rows: OutboundRow[]): WithdrawalCell[] {
  const cells = new Map<string, WithdrawalCell>();
  for (const row of rows) {
    const part = partOf(row);
    if (part === null || row.restaurantId === null) continue;
    const productId = row.productId.toString();
    const month = toParisMonth(row.occurredAt);
    const key = `${productId}:${row.restaurantId}:${month}`;
    const cell = cells.get(key) ?? {
      productId,
      restaurantId: row.restaurantId,
      month,
      platform: 0,
      manual: 0,
      extra: 0,
    };
    cells.set(key, { ...cell, [part]: cell[part] - row.delta });
  }
  return [...cells.values()].filter(
    (c) => c.platform !== 0 || c.manual !== 0 || c.extra !== 0,
  );
}

@Injectable()
export class InventoryWithdrawalsService {
  constructor(
    private readonly prismaService: PrismaService,
    private readonly catalog: InventoryOfficeCatalogService,
  ) {}

  async getYear(supplierId: number, year: number): Promise<WithdrawalsResult> {
    const range = createParisYearRange(year);
    const [products, stores] = await Promise.all([
      this.catalog.listProducts(supplierId),
      this.catalog.listStores(),
    ]);
    const rows = await this.prismaService.inventoryMovement.findMany({
      where: {
        productId: { in: products.map((p) => BigInt(p.id)) },
        occurredAt: { gte: range.gte, lt: range.lt },
        restaurantId: { not: null },
        source: {
          in: [
            ...ORDER_SOURCES,
            MOVEMENT_SOURCE.monthly,
            MOVEMENT_SOURCE.manual,
          ],
        },
      },
      select: {
        productId: true,
        restaurantId: true,
        source: true,
        delta: true,
        occurredAt: true,
      },
    });
    return { supplierId, year, products, stores, cells: buildCells(rows) };
  }

  /** Sets the editable part of each cell (absolute, idempotent). */
  async saveCells(
    supplierId: number,
    inputs: WithdrawalCellInputDto[],
    userId: number,
  ): Promise<SavedCellsResult> {
    const productIds = inputs.map((c) => String(c.productId));
    const occurredAtByMonth = new Map(
      inputs.map((c) => [c.month, monthEntryDate(c.month)]),
    );
    await this.catalog.assertOfficeProducts(productIds, supplierId);
    await this.catalog.assertStoresExist(inputs.map((c) => c.restaurantId));
    await this.assertTotalsNotNegative(inputs);

    await this.prismaService.$transaction(async (tx) => {
      for (const cell of inputs) {
        const productId = String(cell.productId);
        const dedupeKey = monthlyCellKey(
          productId,
          cell.month,
          cell.restaurantId,
        );
        if (cell.extra === 0) {
          await tx.inventoryMovement.deleteMany({ where: { dedupeKey } });
          continue;
        }
        await tx.inventoryMovement.upsert({
          where: { dedupeKey },
          update: { delta: -cell.extra, userId },
          create: {
            productId: BigInt(productId),
            delta: -cell.extra,
            source: MOVEMENT_SOURCE.monthly,
            sourceId: `${cell.month}:${cell.restaurantId}`,
            restaurantId: cell.restaurantId,
            occurredAt: occurredAtByMonth.get(cell.month) as Date,
            userId,
            dedupeKey,
          },
        });
      }
    });

    return {
      cells: await this.readCells(inputs),
      stockByProductId: await this.catalog.stockByProduct([
        ...new Set(productIds),
      ]),
    };
  }

  /** A cell's total (platform + manual + extra) can never go below zero. */
  private async assertTotalsNotNegative(
    inputs: WithdrawalCellInputDto[],
  ): Promise<void> {
    if (inputs.every((c) => c.extra >= 0)) return;
    const current = new Map(
      (await this.readCells(inputs)).map((c) => [
        `${c.productId}:${c.restaurantId}:${c.month}`,
        c,
      ]),
    );
    for (const input of inputs) {
      const cell = current.get(
        `${input.productId}:${input.restaurantId}:${input.month}`,
      );
      const fixed = (cell?.platform ?? 0) + (cell?.manual ?? 0);
      if (fixed + input.extra < 0) {
        throw new BadRequestException('CELL_TOTAL_NEGATIVE');
      }
    }
  }

  /** Re-reads the saved cells so the grid shows server truth. */
  private async readCells(
    inputs: WithdrawalCellInputDto[],
  ): Promise<WithdrawalCell[]> {
    const months = [...new Set(inputs.map((c) => c.month))].sort();
    const year = Number(months[0].slice(0, 4));
    const lastYear = Number(months[months.length - 1].slice(0, 4));
    const range = {
      gte: createParisYearRange(year).gte,
      lt: createParisYearRange(lastYear).lt,
    };
    const rows = await this.prismaService.inventoryMovement.findMany({
      where: {
        productId: { in: [...new Set(inputs.map((c) => BigInt(c.productId)))] },
        restaurantId: { in: [...new Set(inputs.map((c) => c.restaurantId))] },
        occurredAt: range,
      },
      select: {
        productId: true,
        restaurantId: true,
        source: true,
        delta: true,
        occurredAt: true,
      },
    });
    const wanted = new Set(
      inputs.map((c) => `${c.productId}:${c.restaurantId}:${c.month}`),
    );
    const found = buildCells(rows).filter((c) =>
      wanted.has(`${c.productId}:${c.restaurantId}:${c.month}`),
    );
    const foundKeys = new Set(
      found.map((c) => `${c.productId}:${c.restaurantId}:${c.month}`),
    );
    const cleared = inputs
      .filter(
        (c) => !foundKeys.has(`${c.productId}:${c.restaurantId}:${c.month}`),
      )
      .map((c) => ({
        productId: String(c.productId),
        restaurantId: c.restaurantId,
        month: c.month,
        platform: 0,
        manual: 0,
        extra: 0,
      }));
    return [...found, ...cleared];
  }
}
