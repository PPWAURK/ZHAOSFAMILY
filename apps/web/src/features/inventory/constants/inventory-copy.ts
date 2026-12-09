import type { InventoryLang } from "@/features/inventory/constants/inventory-records-copy";
import { MARKETING_COPY, type MarketingCopy } from "@/features/inventory/constants/marketing-copy";
import { UNIFORM_COPY, type UniformCopy } from "@/features/inventory/constants/uniform-copy";
import type { InventoryTab, OfficeSupplierId } from "@/features/inventory/types/bureau";

export const ZHAO_BUREAU_SUPPLIER_ID: OfficeSupplierId = 8;
export const EMBALLAGE_SUPPLIER_ID: OfficeSupplierId = 6;
export const OFFICE_SUPPLIER_IDS: OfficeSupplierId[] = [
  ZHAO_BUREAU_SUPPLIER_ID,
  EMBALLAGE_SUPPLIER_ID,
];
export const INVENTORY_SUPPLIER_NAMES: Record<number, string> = {
  [ZHAO_BUREAU_SUPPLIER_ID]: "ZHAO Bureau",
  [EMBALLAGE_SUPPLIER_ID]: "Emballage",
};
export const INVENTORY_TABS: InventoryTab[] = [
  "overview",
  "purchases",
  "withdrawals",
  "marketing",
  "annual",
  "uniforms",
];

export type InventoryCopy = {
  topStage: string;
  kicker: string;
  title: string;
  titleEm: string;
  lede: string;
  back: string;
  footer: string;
  year: string;
  datePicker: { locale: string; today: string; clear: string };
  tabs: Record<InventoryTab, string>;
  loading: string;
  loadError: string;
  empty: string;
  product: string;
  total: string;
  hiddenTag: string;
  marketing: MarketingCopy;
  uniforms: UniformCopy;
  overview: {
    opening: string;
    purchased: string;
    withdrawn: string;
    adjustment: string;
    remaining: string;
    lastPrice: string;
    countColumn: string;
    count: string;
    countPrompt: (name: string, stock: number) => string;
    countInvalid: string;
    countSaved: (delta: number) => string;
    confirm: string;
    cancel: string;
    hint: string;
  };
  purchases: {
    date: string;
    quantity: string;
    totalHt: string;
    unitHt: string;
    unitHtInput: string;
    note: string;
    handler: string;
    add: string;
    adding: string;
    remove: string;
    removeConfirm: string;
    history: string;
    allProducts: string;
    choose: string;
    invalid: string;
    hint: string;
  };
  withdrawals: {
    month: string;
    exportCsv: string;
    exporting: string;
    platformTag: string;
    legendPlatform: string;
    legendEntry: string;
    breakdown: (platform: number, manual: number, extra: number) => string;
    saving: string;
    saved: string;
    saveError: string;
    negativeError: string;
    unsaved: string;
    hint: string;
  };
  annual: { hint: string; marketingTitle: string };
};

const zh: InventoryCopy = {
  topStage: "办公室库存 · STOCK",
  kicker: "ZHAO's · 库存 · BUREAU",
  title: "办公室",
  titleEm: "库存",
  lede: "按办公室 Excel 的流程：期初 + 进货 − 每月领用 = 剩余。门店在平台下的订单会自动算进领用。",
  back: "返回首页",
  footer: "Since 2011 — ZHAO's Family Holding",
  year: "年份",
  datePicker: { locale: "zh-CN", today: "今天", clear: "清除" },
  tabs: {
    overview: "库存总览",
    purchases: "进货",
    withdrawals: "月度领用",
    annual: "年度汇总",
    marketing: "Marketing 开销",
    uniforms: "工服限量",
  },
  marketing: MARKETING_COPY.zh,
  uniforms: UNIFORM_COPY.zh,
  loading: "加载中…",
  loadError: "加载失败，请重试（可能没有办公室库存权限）。",
  empty: "暂无数据。",
  product: "商品",
  total: "合计",
  hiddenTag: "仅办公室",
  overview: {
    opening: "期初",
    purchased: "进货",
    withdrawn: "领用",
    adjustment: "调整",
    remaining: "剩余",
    lastPrice: "最近进价 HT",
    countColumn: "实物盘点",
    count: "盘点",
    countPrompt: (name, stock) => `「${name}」实际数量是多少？（系统现有 ${stock}）`,
    confirm: "确认",
    cancel: "取消",
    countInvalid: "请输入 0 或正整数。",
    countSaved: (delta) =>
      delta === 0 ? "数量一致，无需调整。" : `已记录调整 ${delta > 0 ? "+" : ""}${delta}。`,
    hint: "剩余 = 期初 + 进货 − 领用 + 调整。点「盘点」填实际数量，系统自动补差额。",
  },
  purchases: {
    date: "日期",
    quantity: "数量",
    totalHt: "总价 HT（€）",
    unitHt: "单价 HT",
    unitHtInput: "单价 HT（€）",
    note: "备注",
    handler: "经手人",
    add: "添加进货",
    adding: "保存中…",
    remove: "删除",
    removeConfirm: "确定删除这条进货记录？",
    history: "进价历史",
    allProducts: "全部商品",
    choose: "选择商品",
    invalid: "请选择商品、日期，并填写正整数数量。",
    hint: "一行录入一次进货：日期、商品、数量，价格（不含税）填单价或总价，另一个自动计算。",
  },
  withdrawals: {
    month: "月份",
    exportCsv: "导出本月 CSV",
    exporting: "导出中…",
    platformTag: "平台",
    legendPlatform: "含平台订单",
    legendEntry: "手工填写",
    breakdown: (p, m, e) => `平台订单 ${p} · 手动出库 ${m} · 表格补录 ${e}`,
    saving: "保存中…",
    saved: "已保存",
    saveError: "保存失败，已保留你的输入，稍后自动重试。",
    negativeError: "格子合计不能小于平台订单数。",
    unsaved: "有未保存的修改，确定离开？",
    hint: "像 Excel 一样直接填写格子，离开格子或按回车自动保存。蓝色小标为平台订单，已自动计入。",
  },
  annual: {
    hint: "全年每个商品在各门店的领用合计（含平台订单）。",
    marketingTitle: "Marketing 物料（全年）",
  },
};

const en: InventoryCopy = {
  topStage: "OFFICE STOCK · 库存",
  kicker: "ZHAO's · STOCK · BUREAU",
  title: "Office ",
  titleEm: "stock",
  lede: "Same flow as the office spreadsheet: opening + purchases − monthly withdrawals = remaining. Store orders placed on the platform are counted automatically.",
  back: "Back to dashboard",
  footer: "Since 2011 — ZHAO's Family Holding",
  year: "Year",
  datePicker: { locale: "en-GB", today: "Today", clear: "Clear" },
  tabs: {
    overview: "Overview",
    purchases: "Purchases",
    withdrawals: "Monthly withdrawals",
    annual: "Year summary",
    marketing: "Marketing costs",
    uniforms: "Uniform quotas",
  },
  marketing: MARKETING_COPY.en,
  uniforms: UNIFORM_COPY.en,
  loading: "Loading…",
  loadError: "Could not load (office inventory permission may be missing).",
  empty: "No data.",
  product: "Product",
  total: "Total",
  hiddenTag: "Office only",
  overview: {
    opening: "Opening",
    purchased: "Purchased",
    withdrawn: "Withdrawn",
    adjustment: "Adjustment",
    remaining: "Remaining",
    lastPrice: "Last price HT",
    countColumn: "Stocktake",
    count: "Count",
    countPrompt: (name, stock) => `Counted quantity of "${name}"? (system: ${stock})`,
    confirm: "Save",
    cancel: "Cancel",
    countInvalid: "Enter 0 or a positive whole number.",
    countSaved: (delta) =>
      delta === 0
        ? "Matches the system, no adjustment."
        : `Adjustment of ${delta > 0 ? "+" : ""}${delta} recorded.`,
    hint: "Remaining = opening + purchased − withdrawn + adjustment. Use “Count” to enter a physical count; the difference is booked automatically.",
  },
  purchases: {
    date: "Date",
    quantity: "Quantity",
    totalHt: "Total HT (€)",
    unitHt: "Unit HT",
    unitHtInput: "Unit HT (€)",
    note: "Note",
    handler: "Handled by",
    add: "Add purchase",
    adding: "Saving…",
    remove: "Delete",
    removeConfirm: "Delete this purchase?",
    history: "Price history",
    allProducts: "All products",
    choose: "Choose a product",
    invalid: "Choose a product and a date, and enter a whole quantity.",
    hint: "One line per purchase: date, product and quantity; enter the unit price or the total (excl. VAT), the other is computed.",
  },
  withdrawals: {
    month: "Month",
    exportCsv: "Export month CSV",
    exporting: "Exporting…",
    platformTag: "app",
    legendPlatform: "Includes platform orders",
    legendEntry: "Entered by hand",
    breakdown: (p, m, e) => `Platform orders ${p} · manual out ${m} · sheet entry ${e}`,
    saving: "Saving…",
    saved: "Saved",
    saveError: "Save failed; your input is kept and will be retried.",
    negativeError: "A cell cannot be lower than its platform orders.",
    unsaved: "Unsaved changes — leave anyway?",
    hint: "Type in the cells like in Excel; leaving a cell or pressing Enter saves it. The blue tag shows platform orders, already counted.",
  },
  annual: {
    hint: "Yearly withdrawals of each product per store (platform orders included).",
    marketingTitle: "Marketing items (year)",
  },
};

const fr: InventoryCopy = {
  topStage: "STOCK BUREAU · 库存",
  kicker: "ZHAO's · STOCK · BUREAU",
  title: "Stock ",
  titleEm: "bureau",
  lede: "Même logique que le tableur du bureau : stock initial + achats − sorties mensuelles = reste. Les commandes passées sur la plateforme sont comptées automatiquement.",
  back: "Retour au tableau de bord",
  footer: "Since 2011 — ZHAO's Family Holding",
  year: "Année",
  datePicker: { locale: "fr-FR", today: "Aujourd'hui", clear: "Effacer" },
  tabs: {
    overview: "Vue d'ensemble",
    purchases: "Achats",
    withdrawals: "Sorties mensuelles",
    annual: "Résumé de l'année",
    marketing: "Dépenses marketing",
    uniforms: "Quotas tenues",
  },
  marketing: MARKETING_COPY.fr,
  uniforms: UNIFORM_COPY.fr,
  loading: "Chargement…",
  loadError: "Chargement impossible (droit stock bureau manquant ?).",
  empty: "Aucune donnée.",
  product: "Produit",
  total: "Total",
  hiddenTag: "Bureau seul",
  overview: {
    opening: "Initial",
    purchased: "Achats",
    withdrawn: "Sorties",
    adjustment: "Ajustement",
    remaining: "Reste",
    lastPrice: "Dernier prix HT",
    countColumn: "Inventaire physique",
    count: "Inventaire",
    countPrompt: (name, stock) => `Quantité comptée pour « ${name} » ? (système : ${stock})`,
    confirm: "Valider",
    cancel: "Annuler",
    countInvalid: "Saisissez 0 ou un entier positif.",
    countSaved: (delta) =>
      delta === 0
        ? "Conforme, aucun ajustement."
        : `Ajustement de ${delta > 0 ? "+" : ""}${delta} enregistré.`,
    hint: "Reste = initial + achats − sorties + ajustement. « Inventaire » enregistre l'écart avec le comptage physique.",
  },
  purchases: {
    date: "Date",
    quantity: "Quantité",
    totalHt: "Total HT (€)",
    unitHt: "Prix unitaire HT",
    unitHtInput: "Prix unitaire HT (€)",
    note: "Note",
    handler: "Saisi par",
    add: "Ajouter l'achat",
    adding: "Enregistrement…",
    remove: "Supprimer",
    removeConfirm: "Supprimer cet achat ?",
    history: "Historique des prix",
    allProducts: "Tous les produits",
    choose: "Choisir un produit",
    invalid: "Choisissez un produit et une date, et une quantité entière.",
    hint: "Une ligne par achat : date, produit et quantité ; saisissez le prix unitaire ou le total HT, l’autre est calculé.",
  },
  withdrawals: {
    month: "Mois",
    exportCsv: "Exporter le mois (CSV)",
    exporting: "Export…",
    platformTag: "appli",
    legendPlatform: "Avec commandes plateforme",
    legendEntry: "Saisie manuelle",
    breakdown: (p, m, e) =>
      `Commandes plateforme ${p} · sorties manuelles ${m} · saisie tableau ${e}`,
    saving: "Enregistrement…",
    saved: "Enregistré",
    saveError: "Échec ; votre saisie est conservée et sera renvoyée.",
    negativeError: "Une case ne peut pas être inférieure aux commandes plateforme.",
    unsaved: "Modifications non enregistrées — quitter quand même ?",
    hint: "Saisissez les cases comme dans Excel ; quitter la case ou Entrée enregistre. L'étiquette bleue indique les commandes plateforme, déjà comptées.",
  },
  annual: {
    hint: "Sorties de l'année par produit et par magasin (commandes plateforme incluses).",
    marketingTitle: "Supports marketing (année)",
  },
};

export const INVENTORY_COPY: Record<InventoryLang, InventoryCopy> = { zh, en, fr };
