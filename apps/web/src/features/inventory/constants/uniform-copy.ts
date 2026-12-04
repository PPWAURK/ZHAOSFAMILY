export type UniformCopy = {
  hint: (factor: number) => string;
  rulesTitle: string;
  kind: string;
  perPerson: string;
  unlimited: string;
  multiplier: string;
  products: string;
  addProduct: string;
  removeProduct: (name: string) => string;
  noPrice: string;
  priceLink: string;
  save: string;
  saved: string;
  saveError: string;
  invalid: string;
  storesTitle: string;
  storesHint: (year: number) => string;
  store: string;
  headcount: string;
  usedOfQuota: (used: number, quota: number) => string;
  usedOnly: (used: number) => string;
  remaining: (count: number) => string;
  exceeded: (count: number) => string;
};

const zh: UniformCopy = {
  hint: (factor) =>
    `门店原价额度 = 门店人数 × 每人件数 × 倍数，每个自然年重新计算。超出部分按 ${factor} 倍单价收费。已领包括门店订单和“月度领用”里手填的数量，扣除退货。`,
  rulesTitle: "每人额度",
  kind: "种类",
  perPerson: "每人每年（件）",
  unlimited: "留空 = 不限量",
  multiplier: "额度倍数",
  products: "对应商品",
  addProduct: "+ 添加商品",
  removeProduct: (name) => `移除 ${name}`,
  noPrice: "单价为 0，超额也不会收费",
  priceLink: "去填写单价",
  save: "保存规则",
  saved: "已保存",
  saveError: "保存失败，请重试。",
  invalid: "请填写整数；倍数至少为 1。",
  storesTitle: "门店人数与剩余额度",
  storesHint: (year) => `${year} 年。填写人数后离开输入框即保存；没填人数的门店不限量。`,
  store: "门店",
  headcount: "人数",
  usedOfQuota: (used, quota) => `已领 ${used} / ${quota}`,
  usedOnly: (used) => `已领 ${used} · 不限量`,
  remaining: (count) => `剩 ${count}`,
  exceeded: (count) => `超出 ${count}`,
};

const en: UniformCopy = {
  hint: (factor) =>
    `Store quota at normal price = headcount × pieces per person × multiplier, per calendar year. Pieces above it cost ${factor}× the unit price. Used counts store orders and office entries, minus returns.`,
  rulesTitle: "Allowance per person",
  kind: "Kind",
  perPerson: "Per person per year",
  unlimited: "empty = no limit",
  multiplier: "Quota multiplier",
  products: "Products",
  addProduct: "+ Add product",
  removeProduct: (name) => `Remove ${name}`,
  noPrice: "Unit price is 0: nothing is charged above the quota",
  priceLink: "Set the price",
  save: "Save rules",
  saved: "Saved",
  saveError: "Saving failed, please retry.",
  invalid: "Use whole numbers; the multiplier is at least 1.",
  storesTitle: "Store headcounts and remaining quota",
  storesHint: (year) =>
    `${year}. A headcount is saved when you leave the field; a store without one is not limited.`,
  store: "Store",
  headcount: "Headcount",
  usedOfQuota: (used, quota) => `${used} / ${quota} used`,
  usedOnly: (used) => `${used} used · no limit`,
  remaining: (count) => `${count} left`,
  exceeded: (count) => `${count} over`,
};

const fr: UniformCopy = {
  hint: (factor) =>
    `Quota au tarif normal = effectif × pièces par personne × coefficient, par année civile. Au-delà, le prix unitaire est multiplié par ${factor}. Le consommé compte les commandes et les saisies du bureau, moins les retours.`,
  rulesTitle: "Dotation par personne",
  kind: "Type",
  perPerson: "Par personne et par an",
  unlimited: "vide = sans limite",
  multiplier: "Coefficient du quota",
  products: "Produits",
  addProduct: "+ Ajouter un produit",
  removeProduct: (name) => `Retirer ${name}`,
  noPrice: "Prix unitaire à 0 : rien n'est facturé hors quota",
  priceLink: "Saisir le prix",
  save: "Enregistrer les règles",
  saved: "Enregistré",
  saveError: "Échec de l'enregistrement, réessayez.",
  invalid: "Saisissez des nombres entiers ; coefficient d'au moins 1.",
  storesTitle: "Effectifs et quota restant par magasin",
  storesHint: (year) =>
    `${year}. L'effectif est enregistré en quittant le champ ; sans effectif, pas de limite.`,
  store: "Magasin",
  headcount: "Effectif",
  usedOfQuota: (used, quota) => `${used} / ${quota} consommé`,
  usedOnly: (used) => `${used} consommé · sans limite`,
  remaining: (count) => `reste ${count}`,
  exceeded: (count) => `dépassé de ${count}`,
};

export const UNIFORM_COPY = { zh, en, fr };
