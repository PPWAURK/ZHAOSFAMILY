import type { MarketingYearResult } from './inventory-marketing.types';

type MonthItem = {
  name: string;
  priceMode: string;
  price: number | null;
  quantities: { restaurantId: number; quantity: number }[];
};

/**
 * Folds one year of monthly items into one row per name. Each month is priced
 * on its own (its unit price or its invoice total), then the costs are added.
 */
export function foldMarketingYear(
  items: readonly MonthItem[],
): MarketingYearResult['items'] {
  const rows = new Map<string, MarketingYearResult['items'][number]>();
  for (const item of items) {
    const monthQuantity = item.quantities.reduce((s, q) => s + q.quantity, 0);
    const cost = invoiceCost(item, monthQuantity);
    const row = rows.get(item.name) ?? {
      name: item.name,
      quantities: {},
      totalQuantity: 0,
      cost: 0,
    };
    for (const q of item.quantities) {
      row.quantities[q.restaurantId] =
        (row.quantities[q.restaurantId] ?? 0) + q.quantity;
    }
    row.totalQuantity += monthQuantity;
    row.cost = round2(row.cost + cost);
    rows.set(item.name, row);
  }
  return [...rows.values()];
}

function invoiceCost(item: MonthItem, monthQuantity: number): number {
  if (item.price === null) return 0;
  if (item.priceMode === 'total') return item.price;
  return item.price * monthQuantity;
}

function round2(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}
