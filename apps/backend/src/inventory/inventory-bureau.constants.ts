/** Suppliers managed on the office inventory page: ZHAO Bureau, Emballage. */
export const OFFICE_INVENTORY_SUPPLIER_IDS = [8, 6] as const;

export const MOVEMENT_SOURCE = {
  manual: 'manual',
  order: 'order',
  orderUpdate: 'order-update',
  orderDelete: 'order-delete',
  monthly: 'monthly',
  purchase: 'purchase',
  opening: 'opening',
  adjustment: 'adjustment',
} as const;

/** Movements written by the store ordering flow. */
export const ORDER_SOURCES: string[] = [
  MOVEMENT_SOURCE.order,
  MOVEMENT_SOURCE.orderUpdate,
  MOVEMENT_SOURCE.orderDelete,
];

/** Movements recorded by the office (exported as in/out records). */
export const OFFICE_RECORD_SOURCES: string[] = [
  MOVEMENT_SOURCE.manual,
  MOVEMENT_SOURCE.monthly,
  MOVEMENT_SOURCE.purchase,
  MOVEMENT_SOURCE.opening,
  MOVEMENT_SOURCE.adjustment,
];

/** Cells per autosave request; keeps one save well under the rate limit. */
export const MAX_CELLS_PER_SAVE = 100;

/** Upper bound for a single quantity typed into the grid or a purchase. */
export const MAX_QUANTITY = 1_000_000;

export function monthlyCellKey(
  productId: string,
  month: string,
  restaurantId: number,
): string {
  return `monthly:${productId}:${month}:${restaurantId}`;
}
