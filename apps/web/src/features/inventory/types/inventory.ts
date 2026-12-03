/** in / out = manual movements; store_order = a store's purchase-order line. */
export type InventoryRecordType = "in" | "out" | "store_order";

export type InventoryRecord = {
  id: string;
  type: InventoryRecordType;
  /** manual, monthly, purchase, opening, adjustment, or order. */
  source: string;
  date: string;
  supplierId: number;
  productId: string;
  productReference: string | null;
  productNameCn: string;
  productDesignationFr: string | null;
  specification: string | null;
  unit: string | null;
  quantity: number;
  restaurantId: number | null;
  restaurantName: string | null;
  orderNumber: string | null;
  deliveryDate: string | null;
  unitPriceHt: string | null;
  lineTotal: string | null;
  handlerName: string | null;
  note: string | null;
};

export type InventoryRecordsResponse = {
  month: string;
  records: InventoryRecord[];
};

export type InventoryRecordFilters = {
  month: string;
  supplierIds: readonly (number | string)[];
  restaurantId?: string;
};
