import type { InventoryRecordType } from "@/features/inventory/types/inventory";

export type InventoryLang = "zh" | "en" | "fr";

export type InventoryRecordsCopy = {
  heading: string;
  hint: string;
  month: string;
  store: string;
  allStores: string;
  type: string;
  allTypes: string;
  export: string;
  loading: string;
  empty: string;
  loadError: string;
  summary: (counts: Record<InventoryRecordType, number>) => string;
  types: Record<InventoryRecordType, string>;
  /** Labels of movement sources (purchase, monthly, opening…). */
  sources: Record<string, string>;
  columns: {
    type: string;
    source: string;
    date: string;
    supplier: string;
    store: string;
    reference: string;
    productCn: string;
    productFr: string;
    specification: string;
    unit: string;
    quantity: string;
    unitPrice: string;
    lineTotal: string;
    orderNumber: string;
    deliveryDate: string;
    handler: string;
    note: string;
  };
};

export const INVENTORY_RECORDS_COPY: Record<InventoryLang, InventoryRecordsCopy> = {
  zh: {
    heading: "月度记录 · 导出",
    hint: "按月份查看入库、出库和各门店订购记录，可导出 CSV（Excel 可直接打开）。",
    month: "月份",
    store: "门店",
    allStores: "全部门店",
    type: "记录类型",
    allTypes: "全部类型",
    export: "导出 CSV",
    loading: "加载中…",
    empty: "该月份暂无记录",
    loadError: "记录加载失败（可能没有库存管理权限）",
    summary: (c) => `入库 ${c.in} 条 · 出库 ${c.out} 条 · 门店订购 ${c.store_order} 条`,
    types: { in: "入库", out: "出库", store_order: "门店订购" },
    sources: {
      manual: "手动",
      monthly: "月度领用",
      purchase: "进货",
      opening: "期初",
      adjustment: "盘点调整",
      order: "门店订单",
    },
    columns: {
      type: "记录类型",
      source: "来源",
      date: "日期",
      supplier: "供应商",
      store: "门店",
      reference: "商品编号",
      productCn: "商品名称（中文）",
      productFr: "商品名称（法文）",
      specification: "规格",
      unit: "单位",
      quantity: "数量",
      unitPrice: "单价 HT",
      lineTotal: "小计 HT",
      orderNumber: "订单号",
      deliveryDate: "交付日期",
      handler: "经手人",
      note: "备注",
    },
  },
  en: {
    heading: "Monthly records · export",
    hint: "Browse stock in, stock out and store orders by month, and export to CSV (opens in Excel).",
    month: "Month",
    store: "Store",
    allStores: "All stores",
    type: "Record type",
    allTypes: "All types",
    export: "Export CSV",
    loading: "Loading…",
    empty: "No records for this month",
    loadError: "Could not load records (inventory permission may be missing)",
    summary: (c) => `${c.in} in · ${c.out} out · ${c.store_order} store order lines`,
    types: { in: "Stock in", out: "Stock out", store_order: "Store order" },
    sources: {
      manual: "Manual",
      monthly: "Monthly withdrawal",
      purchase: "Purchase",
      opening: "Opening",
      adjustment: "Stocktake adjustment",
      order: "Store order",
    },
    columns: {
      type: "Record type",
      source: "Source",
      date: "Date",
      supplier: "Supplier",
      store: "Store",
      reference: "Reference",
      productCn: "Product (Chinese)",
      productFr: "Product (French)",
      specification: "Specification",
      unit: "Unit",
      quantity: "Quantity",
      unitPrice: "Unit price HT",
      lineTotal: "Line total HT",
      orderNumber: "Order number",
      deliveryDate: "Delivery date",
      handler: "Handled by",
      note: "Note",
    },
  },
  fr: {
    heading: "Historique mensuel · export",
    hint: "Entrées, sorties et commandes des magasins par mois, exportables en CSV (compatible Excel).",
    month: "Mois",
    store: "Magasin",
    allStores: "Tous les magasins",
    type: "Type",
    allTypes: "Tous les types",
    export: "Exporter CSV",
    loading: "Chargement…",
    empty: "Aucun enregistrement ce mois-ci",
    loadError: "Impossible de charger (droit de gestion du stock manquant ?)",
    summary: (c) =>
      `${c.in} entrées · ${c.out} sorties · ${c.store_order} lignes de commande magasin`,
    types: { in: "Entrée", out: "Sortie", store_order: "Commande magasin" },
    sources: {
      manual: "Manuel",
      monthly: "Sortie mensuelle",
      purchase: "Achat",
      opening: "Stock initial",
      adjustment: "Ajustement inventaire",
      order: "Commande magasin",
    },
    columns: {
      source: "Origine",
      type: "Type",
      date: "Date",
      supplier: "Fournisseur",
      store: "Magasin",
      reference: "Référence",
      productCn: "Produit (chinois)",
      productFr: "Produit (français)",
      specification: "Spécification",
      unit: "Unité",
      quantity: "Quantité",
      unitPrice: "Prix unitaire HT",
      lineTotal: "Total ligne HT",
      orderNumber: "N° de commande",
      deliveryDate: "Date de livraison",
      handler: "Saisi par",
      note: "Remarque",
    },
  },
};
