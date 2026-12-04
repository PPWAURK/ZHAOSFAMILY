import type { OfficeStore } from "@/features/inventory/types/bureau";

export type PriceMode = "unit" | "total";

export type MarketingItem = {
  id: number;
  month: string;
  name: string;
  priceMode: PriceMode;
  /** Unit price or invoice total HT depending on priceMode. */
  price: number | null;
  /** Quantity per restaurant id. */
  quantities: Record<number, number>;
};

export type MarketingMonth = {
  month: string;
  stores: OfficeStore[];
  items: MarketingItem[];
  /** Advertising fee (EUR) per restaurant id. */
  adFees: Record<number, number>;
};

export type MarketingQuantityInput = {
  itemId: number;
  restaurantId: number;
  quantity: number;
};

export type MarketingAdFeeInput = { month: string; restaurantId: number; amount: number };

export type MarketingCellsInput = {
  quantities: MarketingQuantityInput[];
  adFees: MarketingAdFeeInput[];
};

export type MarketingYear = {
  year: number;
  items: {
    name: string;
    /** Quantity per restaurant id, summed over the months. */
    quantities: Record<number, number>;
    totalQuantity: number;
    /** Invoice total HT over the year (EUR). */
    cost: number;
  }[];
  /** Advertising fee (EUR) per restaurant id, summed over the year. */
  adFees: Record<number, number>;
};
