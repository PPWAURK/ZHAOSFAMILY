import type { MarketingItem } from "@/features/inventory/types/marketing";

type AdFees = Readonly<Record<number, number>>;

export type MonthSummary = {
  adFees: number;
  /** Cost of all printed items. */
  items: number;
  total: number;
  /** Invoice amounts that no store received yet (no quantity entered). */
  unallocated: number;
};

export function itemQuantity(item: MarketingItem): number {
  return Object.values(item.quantities).reduce((sum, value) => sum + value, 0);
}

/** Price per piece; undefined while it cannot be known. */
export function unitPrice(item: MarketingItem): number | undefined {
  if (item.price === null) return undefined;
  if (item.priceMode === "unit") return item.price;
  const quantity = itemQuantity(item);
  return quantity > 0 ? item.price / quantity : undefined;
}

/** Invoice total HT of the item for the month. */
export function invoiceTotal(item: MarketingItem): number | undefined {
  if (item.price === null) return undefined;
  if (item.priceMode === "total") return item.price;
  const quantity = itemQuantity(item);
  return quantity > 0 ? item.price * quantity : undefined;
}

/** Advertising fee of a store plus its share of every item. */
export function storeCost(
  items: readonly MarketingItem[],
  adFees: AdFees,
  restaurantId: number,
): number {
  return items.reduce(
    (sum, item) => sum + (item.quantities[restaurantId] ?? 0) * (unitPrice(item) ?? 0),
    adFees[restaurantId] ?? 0,
  );
}

export function monthSummary(items: readonly MarketingItem[], adFees: AdFees): MonthSummary {
  const fees = Object.values(adFees).reduce((sum, value) => sum + value, 0);
  const printed = items.reduce((sum, item) => sum + (invoiceTotal(item) ?? 0), 0);
  const unallocated = items
    .filter((item) => itemQuantity(item) === 0)
    .reduce((sum, item) => sum + (invoiceTotal(item) ?? 0), 0);
  return { adFees: fees, items: printed, total: fees + printed, unallocated };
}

/** Rounds for display and drops useless zeros: 2.50000 → "2.5". */
export function formatNumber(value: number | undefined, decimals: number): string {
  if (value === undefined) return "";
  return String(Number(value.toFixed(decimals)));
}

export function formatEuro(value: number): string {
  return `${value.toFixed(2)} €`;
}
