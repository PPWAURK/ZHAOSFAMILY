import type { Prisma } from '@prisma/client';

import {
  MOVEMENT_SOURCE,
  ORDER_SOURCES,
} from '../inventory/inventory-bureau.constants';
import { createParisYearRange } from '../inventory/inventory-dates';
import { buildCells } from '../inventory/inventory-withdrawals.service';

export type UsageQuery = {
  productIds: string[];
  year: number;
  restaurantId?: number;
  /** Order being edited: its own pieces must not count against itself. */
  excludeOrderId?: number;
  /** Only count what was received before this moment (edited order date). */
  before?: Date;
};

type UsageClient = Pick<
  Prisma.TransactionClient,
  'inventoryMovement' | 'purchaseReturnItem'
>;

export function usageKey(restaurantId: number, productId: string): string {
  return `${restaurantId}:${productId}`;
}

function yearWindow(query: UsageQuery): { gte: Date; lt: Date } {
  const range = createParisYearRange(query.year);
  const lt = query.before && query.before < range.lt ? query.before : range.lt;
  return { gte: range.gte, lt };
}

function findOutbound(client: UsageClient, query: UsageQuery) {
  const range = yearWindow(query);
  const excluded =
    query.excludeOrderId === undefined
      ? {}
      : {
          NOT: {
            source: { in: ORDER_SOURCES },
            sourceId: String(query.excludeOrderId),
          },
        };
  return client.inventoryMovement.findMany({
    where: {
      productId: { in: query.productIds.map((id) => BigInt(id)) },
      restaurantId: query.restaurantId ?? { not: null },
      occurredAt: { gte: range.gte, lt: range.lt },
      source: {
        in: [...ORDER_SOURCES, MOVEMENT_SOURCE.monthly, MOVEMENT_SOURCE.manual],
      },
      ...excluded,
    },
    select: {
      productId: true,
      restaurantId: true,
      source: true,
      delta: true,
      occurredAt: true,
    },
  });
}

function findReturns(client: UsageClient, query: UsageQuery) {
  const range = yearWindow(query);
  return client.purchaseReturnItem.findMany({
    where: {
      productId: { in: query.productIds.map((id) => BigInt(id)) },
      purchaseReturn: {
        restaurantId: query.restaurantId,
        purchaseOrder: { createdAt: { gte: range.gte, lt: range.lt } },
      },
    },
    select: {
      productId: true,
      quantity: true,
      purchaseReturn: { select: { restaurantId: true } },
    },
  });
}

/**
 * Pieces each store received in a year: store orders plus what the office
 * recorded by hand, minus returns. Keyed by `usageKey`.
 */
export async function loadUsage(
  client: UsageClient,
  query: UsageQuery,
): Promise<Map<string, number>> {
  if (query.productIds.length === 0) return new Map();
  const outbound = await findOutbound(client, query);
  const returns = await findReturns(client, query);
  const used = new Map<string, number>();
  const add = (key: string, pieces: number) =>
    used.set(key, (used.get(key) ?? 0) + pieces);
  for (const cell of buildCells(outbound)) {
    const key = usageKey(cell.restaurantId, cell.productId);
    add(key, cell.platform + cell.manual + cell.extra);
  }
  for (const row of returns) {
    const productId = row.productId.toString();
    add(usageKey(row.purchaseReturn.restaurantId, productId), -row.quantity);
  }
  return used;
}
