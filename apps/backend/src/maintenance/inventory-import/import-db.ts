import type { Prisma, PrismaClient } from '@prisma/client';
import {
  MOVEMENT_SOURCE,
  ORDER_SOURCES,
  monthlyCellKey,
} from '../../inventory/inventory-bureau.constants';
import { toParisMonth } from '../../inventory/inventory-dates';
import {
  BUREAU_SUPPLIER_ID,
  IMPORT_YEAR,
  PRODUCTS,
  type ProductKey,
} from './import-config';

type Db = PrismaClient | Prisma.TransactionClient;

export type ExistingMovement = {
  id: bigint;
  productId: string;
  delta: number;
  source: string;
  sourceId: string | null;
  restaurantId: number | null;
  occurredAt: Date;
  reason: string | null;
  dedupeKey: string | null;
};

export type BackfillMovement = {
  productId: string;
  delta: number;
  sourceId: string;
  restaurantId: number;
  occurredAt: Date;
  userId: number | null;
  dedupeKey: string;
};

export const OFFICE_SUPPLIERS = [8, 6];
const YEAR_START = new Date(`${IMPORT_YEAR - 1}-12-31T23:00:00.000Z`);
const YEAR_END = new Date(`${IMPORT_YEAR}-12-31T23:00:00.000Z`);

export function newProductId(key: ProductKey): string {
  return `new:${key}`;
}

/** Workbook products → Bureau product ids; missing office items get placeholders. */
export async function resolveProducts(
  db: Db,
): Promise<Map<ProductKey, string>> {
  const products = await db.product.findMany({
    where: { supplierId: BUREAU_SUPPLIER_ID },
    select: { id: true, designationFr: true, unit: true },
  });
  const ids = new Map<ProductKey, string>();
  for (const config of PRODUCTS) {
    const wanted = config.match ?? {
      designationFr: config.create?.designationFr,
      unit: null,
    };
    const found = products.filter(
      (p) =>
        p.designationFr?.trim() === wanted.designationFr &&
        (p.unit?.trim() ?? null) === wanted.unit,
    );
    if (found.length > 1)
      throw new Error(`Several products match ${config.key}`);
    if (found.length === 0 && config.match)
      throw new Error(`Bureau product not found: ${config.key}`);
    ids.set(
      config.key,
      found[0] ? found[0].id.toString() : newProductId(config.key),
    );
  }
  return ids;
}

export async function createMissingProducts(
  db: Db,
  ids: Map<ProductKey, string>,
): Promise<Map<ProductKey, string>> {
  const resolved = new Map(ids);
  let sortOrder = 100;
  for (const config of PRODUCTS) {
    sortOrder += 1;
    if (resolved.get(config.key) !== newProductId(config.key) || !config.create)
      continue;
    const created = await db.product.create({
      data: {
        supplierId: BUREAU_SUPPLIER_ID,
        category: 'other',
        nameCn: config.create.nameCn,
        designationFr: config.create.designationFr,
        isActive: false,
        isInStock: false,
        sortOrder,
      },
      select: { id: true },
    });
    resolved.set(config.key, created.id.toString());
  }
  return resolved;
}

export async function restaurantsByStoreCode(
  db: Db,
): Promise<Map<number, number>> {
  const rows = await db.restaurant.findMany({
    select: { id: true, storeCode: true },
  });
  return new Map(
    rows.filter((r) => r.storeCode !== null).map((r) => [r.storeCode, r.id]),
  );
}

/** All movements of the given products (any year). */
export async function loadMovements(
  db: Db,
  productIds: string[],
): Promise<ExistingMovement[]> {
  const ids = productIds
    .filter((id) => !id.startsWith('new:'))
    .map((id) => BigInt(id));
  const rows = await db.inventoryMovement.findMany({
    where: { productId: { in: ids } },
    select: {
      id: true,
      productId: true,
      delta: true,
      source: true,
      sourceId: true,
      restaurantId: true,
      occurredAt: true,
      reason: true,
      dedupeKey: true,
    },
    orderBy: [{ occurredAt: 'asc' }, { id: 'asc' }],
  });
  return rows.map((r) => ({ ...r, productId: r.productId.toString() }));
}

export function isInYear(date: Date): boolean {
  return date >= YEAR_START && date < YEAR_END;
}

/** Order movements for office-supplier orders of the year that never booked stock. */
export async function planOrderBackfill(db: Db): Promise<BackfillMovement[]> {
  const orders = await db.purchaseOrder.findMany({
    where: {
      supplierId: { in: OFFICE_SUPPLIERS },
      createdAt: { gte: YEAR_START, lt: YEAR_END },
    },
    select: {
      id: true,
      restaurantId: true,
      createdAt: true,
      createdByUserId: true,
      items: { select: { productId: true, quantity: true } },
    },
  });
  const booked = await db.inventoryMovement.findMany({
    where: {
      source: { in: ORDER_SOURCES },
      sourceId: { in: orders.map((o) => String(o.id)) },
    },
    select: { sourceId: true },
    distinct: ['sourceId'],
  });
  const bookedIds = new Set(booked.map((b) => b.sourceId));
  return orders
    .filter((order) => !bookedIds.has(String(order.id)))
    .flatMap((order) => {
      const byProduct = new Map<string, number>();
      for (const item of order.items) {
        const key = item.productId.toString();
        byProduct.set(key, (byProduct.get(key) ?? 0) + item.quantity);
      }
      // Include-all suppliers store zero-quantity lines; they move no stock.
      return [...byProduct]
        .filter(([, quantity]) => quantity !== 0)
        .map(([productId, quantity]) => ({
          productId,
          delta: -quantity,
          sourceId: String(order.id),
          restaurantId: order.restaurantId,
          occurredAt: order.createdAt,
          userId: order.createdByUserId,
          dedupeKey: `order-backfill:${order.id}:${productId}`,
        }));
    });
}

/** Sums outbound quantities per month cell for one kind of movement. */
export function sumByCell(
  rows: {
    productId: string;
    delta: number;
    restaurantId: number | null;
    occurredAt: Date;
  }[],
): Map<string, number> {
  const sums = new Map<string, number>();
  for (const row of rows) {
    if (row.restaurantId === null || !isInYear(row.occurredAt)) continue;
    const key = monthlyCellKey(
      row.productId,
      toParisMonth(row.occurredAt),
      row.restaurantId,
    );
    sums.set(key, (sums.get(key) ?? 0) - row.delta);
  }
  return sums;
}

export function isOrderMovement(source: string): boolean {
  return ORDER_SOURCES.includes(source);
}

export function isManualOutbound(row: {
  source: string;
  delta: number;
}): boolean {
  return row.source === MOVEMENT_SOURCE.manual && row.delta < 0;
}
