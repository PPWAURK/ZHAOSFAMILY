import { OVER_QUOTA_PRICE_FACTOR } from './uniform-quota.constants';
import type { UniformRuleItem, UniformUsage } from './uniform-quota.types';

export type PriceableLine = {
  product: { id: bigint };
  quantity: number;
  unitPrice: number;
  lineTotal: number;
};

export type PricedLine<T> = T & { overQuota?: boolean };

function roundCents(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

/** Quota = headcount × pieces per person × multiplier. */
export function buildUsage(
  item: UniformRuleItem,
  headcount: number | null,
  quotaMultiplier: number,
  usedByProduct: ReadonlyMap<string, number>,
): UniformUsage {
  const used = item.productIds.reduce(
    (sum, productId) => sum + (usedByProduct.get(productId) ?? 0),
    0,
  );
  const quota =
    headcount === null || item.perPerson === null
      ? null
      : headcount * item.perPerson * quotaMultiplier;
  const remaining = quota === null ? null : Math.max(quota - used, 0);
  return { itemId: item.id, quota, used, remaining };
}

function overQuotaLine<T extends PriceableLine>(
  line: T,
  quantity: number,
): PricedLine<T> {
  const unitPrice = roundCents(line.unitPrice * OVER_QUOTA_PRICE_FACTOR);
  return {
    ...line,
    quantity,
    unitPrice,
    lineTotal: roundCents(unitPrice * quantity),
    overQuota: true,
  };
}

/**
 * Splits order lines into the pieces still inside the quota and the pieces
 * above it. Lines sharing a uniform kind consume the same remainder, in order.
 */
export function splitByQuota<T extends PriceableLine>(
  lines: T[],
  remainingByItem: ReadonlyMap<number, number>,
  itemByProduct: ReadonlyMap<string, number>,
): PricedLine<T>[] {
  const left = new Map(remainingByItem);
  return lines.flatMap((line): PricedLine<T>[] => {
    const itemId = itemByProduct.get(line.product.id.toString());
    const remaining = itemId === undefined ? undefined : left.get(itemId);
    if (itemId === undefined || remaining === undefined || line.quantity <= 0) {
      return [line];
    }
    const within = Math.min(line.quantity, remaining);
    left.set(itemId, remaining - within);
    if (within === line.quantity) return [line];
    const over = overQuotaLine(line, line.quantity - within);
    if (within === 0) return [over];
    const lineTotal = roundCents(line.unitPrice * within);
    return [{ ...line, quantity: within, lineTotal }, over];
  });
}
