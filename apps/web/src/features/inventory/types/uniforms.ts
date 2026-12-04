export type UniformUsage = {
  itemId: number;
  /** Pieces sold at the normal price this year; null when not limited. */
  quota: number | null;
  used: number;
  remaining: number | null;
};

export type UniformRuleItem = {
  id: number;
  nameZh: string;
  nameFr: string;
  perPerson: number | null;
  productIds: string[];
};

export type UniformProduct = {
  id: string;
  nameCn: string;
  designationFr: string | null;
  unit: string | null;
  unitPriceHt: number;
};

export type UniformStoreRow = {
  restaurantId: number;
  name: string;
  headcount: number | null;
  usage: UniformUsage[];
};

export type UniformOverview = {
  year: number;
  quotaMultiplier: number;
  priceFactor: number;
  items: UniformRuleItem[];
  products: UniformProduct[];
  stores: UniformStoreRow[];
};

export type UniformRulesInput = {
  quotaMultiplier: number;
  items: { id: number; perPerson: number | null; productIds: string[] }[];
};
