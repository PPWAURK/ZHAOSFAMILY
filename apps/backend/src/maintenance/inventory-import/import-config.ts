/**
 * Business inputs of the 2026 office inventory import, kept apart from the
 * code so they can be reviewed line by line. Quantities in the workbook are
 * converted to pieces with the factors below (the stock ledger is in pieces).
 */

export type ProductKey =
  | 'carte'
  | 'casquette'
  | 'sweatL'
  | 'sweatXL'
  | 'tshirtL'
  | 'tshirtXL'
  | 'tablier'
  | 'livre'
  | 'stickerBouchon'
  | 'stickerCarton'
  | 'stickerPot'
  | 'bouchon'
  | 'carton'
  | 'ficelle'
  | 'minuteur'
  | 'pageGarde';

export type ProductConfig = {
  key: ProductKey;
  /** French part of the `achat` header, before the slash. */
  achatHeader: string | null;
  /** Row on the month sheets (rows 4-20). */
  monthRow: number;
  /** Existing Bureau product: designation_fr and unit (size) to match. */
  match?: { designationFr: string; unit: string | null };
  /** Office-only product created hidden from store ordering. */
  create?: { nameCn: string; designationFr: string };
  /** Opening count on the opening date, in workbook units. */
  opening: number;
  /** Constant added in the Base total formula (B column), in pieces. */
  baseConstant?: number;
  /** Constant added in the Base remaining formula (G column), in pieces. */
  remainingConstant?: number;
  /** Pieces per workbook unit for the opening and purchases. */
  stockFactor?: number;
  /** Pieces per month-sheet unit, by month sheet (default 1). */
  monthFactors?: Partial<Record<string, number>>;
};

export const IMPORT_YEAR = 2026;
export const BUREAU_SUPPLIER_ID = 8;
/** Date of the opening count (the Base sheet subtracts January onwards). */
export const OPENING_DATE = '2026-01-01';

export const MONTH_SHEETS = [
  'janvier',
  'fevrier',
  'mars',
  'avril',
  'mai',
  'june',
  'juillet',
  'aout',
  'septembre',
  'octobre',
  'novembre',
  'decembre',
] as const;

/** Month-sheet column header (suffix "-NN" removed) → restaurant store code. */
export const STORE_CODES: Record<string, number> = {
  CSM: 1,
  GB: 2,
  LOUVRE: 3,
  OPERA: 4,
  MONTPARNASSE: 5,
  MÉNILMONTANT: 6,
  SGDP: 7,
  BOULOGNE: 8,
  BASTILLE: 9,
  'ST BONIFACE': 10,
  BATIGNOLLE: 11,
  LEVALLOIS: 12,
  PARLY: 13,
  BUREAU: 0,
};

export const PRODUCTS: ProductConfig[] = [
  {
    key: 'carte',
    achatHeader: 'Carte de visite',
    monthRow: 4,
    match: { designationFr: 'Carte de visite', unit: null },
    opening: 6 + 25,
  },
  {
    key: 'casquette',
    achatHeader: 'Casquettes',
    monthRow: 5,
    match: { designationFr: 'Casquette de ZHAO', unit: null },
    opening: 472 + 39,
  },
  {
    key: 'sweatL',
    achatHeader: 'Sweat Taille L',
    monthRow: 6,
    match: { designationFr: 'Sweat de ZHAO', unit: 'Taille L' },
    opening: 34 + 21,
  },
  {
    key: 'sweatXL',
    achatHeader: 'Sweat XL',
    monthRow: 7,
    match: { designationFr: 'Sweat de ZHAO', unit: 'Taille XL' },
    opening: 12 + 11,
  },
  {
    key: 'tshirtL',
    achatHeader: 'T-shirts Taille L',
    monthRow: 8,
    match: { designationFr: 'T-shirt de ZHAO', unit: 'Taille L' },
    opening: 554 + 55,
    remainingConstant: -2,
  },
  {
    key: 'tshirtXL',
    achatHeader: 'T-shirts Taille XL',
    monthRow: 9,
    match: { designationFr: 'T-shirt de ZHAO', unit: 'Taille XL' },
    opening: 356 + 35,
    remainingConstant: -4,
  },
  {
    key: 'tablier',
    achatHeader: 'Tablier',
    monthRow: 10,
    match: { designationFr: 'Tablier de ZHAO', unit: null },
    opening: 44,
  },
  {
    key: 'livre',
    achatHeader: 'Livre ShanXi',
    monthRow: 11,
    match: { designationFr: 'La cuisine chinoise du Shaanxi', unit: null },
    opening: 50,
    remainingConstant: -2,
  },
  {
    key: 'stickerBouchon',
    achatHeader: 'Autocollants bouchons HP',
    monthRow: 13,
    create: {
      nameCn: '辣椒油瓶盖贴纸',
      designationFr: 'Autocollants bouchons HP',
    },
    opening: 61,
    baseConstant: -16,
  },
  {
    key: 'stickerCarton',
    achatHeader: 'Autocollants cartons HP',
    monthRow: 14,
    create: { nameCn: '包装盒贴纸', designationFr: 'Autocollants cartons HP' },
    opening: 34,
    baseConstant: 2,
  },
  {
    key: 'stickerPot',
    achatHeader: 'Autocollants pot HP',
    monthRow: 15,
    create: { nameCn: '辣椒油瓶身贴纸', designationFr: 'Autocollants pot HP' },
    opening: 112,
    baseConstant: -23,
  },
  {
    key: 'bouchon',
    achatHeader: 'Bouchons',
    monthRow: 16,
    create: { nameCn: '瓶盖', designationFr: 'Bouchons' },
    opening: 12,
    // TO CONFIRM: Base counts bouchons in bags of 50 and divides month cells by 50.
    stockFactor: 50,
  },
  {
    key: 'carton',
    achatHeader: 'Cartons HP',
    monthRow: 17,
    create: { nameCn: '包装盒', designationFr: 'Cartons HP' },
    opening: 1412,
    baseConstant: -100,
    // TO CONFIRM: opening in pieces; purchase 67.2 read as packs of 25 (=1680).
    stockFactor: 1,
    monthFactors: { aout: 25, septembre: 25, octobre: 25 },
  },
  {
    key: 'ficelle',
    achatHeader: 'Ficelles',
    monthRow: 18,
    create: { nameCn: '包装盒线', designationFr: 'Ficelles' },
    opening: 1148,
  },
  {
    key: 'minuteur',
    achatHeader: null,
    monthRow: 19,
    create: { nameCn: '计时器', designationFr: 'Minuteur' },
    opening: 29,
    baseConstant: 1,
  },
  {
    key: 'pageGarde',
    achatHeader: 'Page de Garde Menu',
    monthRow: 20,
    create: { nameCn: '菜单夹', designationFr: 'Page de Garde Menu' },
    opening: 32,
  },
];

/** Per-product override of the purchase factor (pieces per workbook unit). */
export const PURCHASE_FACTORS: Partial<Record<ProductKey, number>> = {
  // TO CONFIRM: 67.2 cartons purchased = 67.2 packs of 25 = 1680 pieces.
  carton: 25,
};
