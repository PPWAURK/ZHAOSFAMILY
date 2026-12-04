import type { PriceMode } from './dto/marketing.dto';
import type { OfficeStore } from './inventory-bureau.types';

export type MarketingItemView = {
  id: number;
  month: string;
  name: string;
  priceMode: PriceMode;
  /** Unit price or invoice total HT depending on priceMode. */
  price: number | null;
  /** Quantity per restaurant id. */
  quantities: Record<number, number>;
};

export type MarketingMonthResult = {
  month: string;
  stores: OfficeStore[];
  items: MarketingItemView[];
  /** Advertising fee (EUR) per restaurant id. */
  adFees: Record<number, number>;
};

export type MarketingYearResult = {
  year: number;
  /** Items summed over the year, one row per name. */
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
