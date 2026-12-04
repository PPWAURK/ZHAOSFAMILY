export type UniformUsage = {
  itemId: number;
  /** Pieces sold at the normal price this year; null when not limited. */
  quota: number | null;
  used: number;
  remaining: number | null;
};

export type UniformStoreItem = UniformUsage & {
  nameZh: string;
  nameFr: string;
  productIds: string[];
};

export type UniformStoreStatus = {
  year: number;
  priceFactor: number;
  items: UniformStoreItem[];
};

export type UniformRuleItem = {
  id: number;
  nameZh: string;
  nameFr: string;
  perPerson: number | null;
  productIds: string[];
};

export type UniformRules = {
  quotaMultiplier: number;
  items: UniformRuleItem[];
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

export type UniformOverview = UniformRules & {
  year: number;
  priceFactor: number;
  products: UniformProduct[];
  stores: UniformStoreRow[];
};
