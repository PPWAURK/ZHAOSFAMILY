export type MarketingCopy = {
  hint: string;
  itemName: string;
  addItem: string;
  item: string;
  totalHt: string;
  quantity: string;
  adFee: string;
  storeTotal: string;
  monthTotal: string;
  adFeesTotal: string;
  itemsTotal: string;
  unallocated: (amount: string) => string;
  remove: string;
  removeConfirm: (name: string) => string;
  saving: string;
  saved: string;
  saveError: string;
  invalid: string;
  exists: string;
  gone: string;
};

export const MARKETING_COPY: Record<"zh" | "en" | "fr", MarketingCopy> = {
  zh: {
    hint: "每家门店一笔广告费，加上物料数量。物料价格（HT）填单价或发票总价，另一个按当月总数量自动算。本页不区分 Bureau / Emballage。",
    itemName: "新物料名称（如 海报 Affiche A5）",
    addItem: "添加物料",
    item: "物料",
    totalHt: "总价 HT",
    quantity: "数量合计",
    adFee: "广告费 €",
    storeTotal: "门店合计",
    monthTotal: "本月合计",
    adFeesTotal: "广告费",
    itemsTotal: "物料",
    unallocated: (amount) => `有 ${amount} 的物料还没填门店数量，未分摊到门店。`,
    remove: "删除",
    removeConfirm: (name) => `确定删除「${name}」和它的门店数量？`,
    saving: "保存中…",
    saved: "已保存。",
    saveError: "保存失败，稍后自动重试。",
    invalid: "请输入 0 或正数。",
    exists: "本月已有同名物料。",
    gone: "该物料已被删除，页面已刷新。",
  },
  en: {
    hint: "One advertising fee per store plus printed item quantities. Enter an item's unit price or invoice total (excl. VAT); the other follows the month's quantity. Shared by Bureau and Emballage.",
    itemName: "New item name (e.g. A5 poster)",
    addItem: "Add item",
    item: "Item",
    totalHt: "Total HT",
    quantity: "Quantity",
    adFee: "Ad fee €",
    storeTotal: "Store total",
    monthTotal: "Month total",
    adFeesTotal: "Ad fees",
    itemsTotal: "Items",
    unallocated: (amount) => `${amount} of items have no store quantity yet.`,
    remove: "Delete",
    removeConfirm: (name) => `Delete “${name}” and its store quantities?`,
    saving: "Saving…",
    saved: "Saved.",
    saveError: "Could not save, retrying shortly.",
    invalid: "Enter 0 or a positive number.",
    exists: "This month already has an item with that name.",
    gone: "That item was deleted; the page was reloaded.",
  },
  fr: {
    hint: "Un budget publicité par magasin, plus les quantités de supports. Saisissez le prix unitaire ou le total HT de la facture ; l’autre suit la quantité du mois. Commun à Bureau et Emballage.",
    itemName: "Nom du support (ex. affiche A5)",
    addItem: "Ajouter",
    item: "Support",
    totalHt: "Total HT",
    quantity: "Quantité",
    adFee: "Publicité €",
    storeTotal: "Total magasin",
    monthTotal: "Total du mois",
    adFeesTotal: "Publicité",
    itemsTotal: "Supports",
    unallocated: (amount) => `${amount} de supports sans quantité par magasin.`,
    remove: "Supprimer",
    removeConfirm: (name) => `Supprimer « ${name} » et ses quantités ?`,
    saving: "Enregistrement…",
    saved: "Enregistré.",
    saveError: "Échec de l’enregistrement, nouvel essai bientôt.",
    invalid: "Saisissez 0 ou un nombre positif.",
    exists: "Un support du même nom existe déjà ce mois-ci.",
    gone: "Ce support a été supprimé ; page rechargée.",
  },
};
