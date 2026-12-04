/** Office inventory (ZHAO Bureau, Emballage) as returned by /inventory/bureau. */

export type OfficeSupplierId = 8 | 6;

export type InventoryTab =
  | "overview"
  | "purchases"
  | "withdrawals"
  | "annual"
  | "marketing"
  | "uniforms";

export type OfficeProduct = {
  id: string;
  reference: string | null;
  nameCn: string;
  designationFr: string | null;
  specification: string | null;
  unit: string | null;
  /** false = office-only item, hidden from store ordering. */
  isActive: boolean;
};

export type OfficeStore = {
  id: number;
  name: string;
  storeCode: number | null;
};

export type OverviewLine = OfficeProduct & {
  opening: number;
  purchased: number;
  withdrawn: number;
  adjustment: number;
  remaining: number;
  stock: number;
  lastUnitPriceHt: string | null;
};

export type OverviewResult = {
  supplierId: number;
  year: number;
  lines: OverviewLine[];
};

/** One product × store × month cell: total = platform + manual + extra. */
export type WithdrawalCell = {
  productId: string;
  restaurantId: number;
  month: string;
  platform: number;
  manual: number;
  extra: number;
};

export type WithdrawalsResult = {
  supplierId: number;
  year: number;
  products: OfficeProduct[];
  stores: OfficeStore[];
  cells: WithdrawalCell[];
};

export type WithdrawalCellInput = {
  productId: number;
  restaurantId: number;
  month: string;
  extra: number;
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

export type CreatePurchaseInput = {
  productId: number;
  occurredOn: string;
  quantity: number;
  totalPriceHt?: number;
  note?: string;
};

export type AdjustmentResult = {
  productId: string;
  previousStock: number;
  countedQuantity: number;
  delta: number;
};
