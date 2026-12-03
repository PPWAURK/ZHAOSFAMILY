export type OfficeProduct = {
  id: string;
  reference: string | null;
  nameCn: string;
  designationFr: string | null;
  specification: string | null;
  unit: string | null;
  isActive: boolean;
};

export type OfficeStore = {
  id: number;
  name: string;
  storeCode: number;
};

/** One row of the 库存总览 tab (Excel sheet "Base", upper half). */
export type OverviewLine = OfficeProduct & {
  opening: number;
  purchased: number;
  withdrawn: number;
  adjustment: number;
  remaining: number;
  /** Current stock over all time (what store ordering checks). */
  stock: number;
  lastUnitPriceHt: string | null;
};

export type OverviewResult = {
  supplierId: number;
  year: number;
  lines: OverviewLine[];
};

/** One store cell of a monthly withdrawal sheet. */
export type WithdrawalCell = {
  productId: string;
  restaurantId: number;
  month: string;
  /** From store purchase orders (read-only). */
  platform: number;
  /** Manual outbound movements tagged with this store (read-only). */
  manual: number;
  /** Quantity typed into the grid (editable). */
  extra: number;
};

export type WithdrawalsResult = {
  supplierId: number;
  year: number;
  products: OfficeProduct[];
  stores: OfficeStore[];
  cells: WithdrawalCell[];
};

export type SavedCellsResult = {
  cells: WithdrawalCell[];
  stockByProductId: Record<string, number>;
};

export type PurchaseItem = {
  id: string;
  productId: string;
  productNameCn: string;
  productDesignationFr: string | null;
  date: string;
  quantity: number;
  totalPriceHt: string | null;
  unitPriceHt: string | null;
  note: string | null;
  handlerName: string | null;
};

export type AdjustmentResult = {
  productId: string;
  previousStock: number;
  countedQuantity: number;
  delta: number;
};
