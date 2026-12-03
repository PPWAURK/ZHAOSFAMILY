/**
 * Pure readers for the workbook JSON written by
 * scripts/extract-inventory-workbook.py. No database access here.
 */

export type CellValue = string | number | boolean | null;
export type Sheet = Record<string, { v: CellValue; f?: string }>;
export type Workbook = { sheets: Record<string, Sheet> };

export type WorkbookPurchase = {
  header: string;
  block: number;
  date: string;
  /** True when the date cell is empty and the block's first date was used. */
  dateGuessed: boolean;
  quantity: number;
  totalPriceHt: number | null;
};

export type WorkbookCell = {
  row: number;
  storeHeader: string;
  value: number;
};

export type MonthTotalMismatch = {
  row: number;
  recomputed: number;
  sheetTotal: CellValue;
};

const ACHAT_BLOCK_ROWS = [2, 6, 10, 14];
const ACHAT_COLUMNS = 'BCDEFGHIJKLMNOP'.split('');
const MONTH_FIRST_ROW = 4;
const MONTH_LAST_ROW = 20;
const MONTH_TOTAL_ROW = 12;
const HEADER_ROW = 2;
const EXCEL_EPOCH_MS = Date.UTC(1899, 11, 30);
const DAY_MS = 86_400_000;

function columnLetters(index: number): string {
  let n = index;
  let letters = '';
  do {
    letters = String.fromCharCode(65 + (n % 26)) + letters;
    n = Math.floor(n / 26) - 1;
  } while (n >= 0);
  return letters;
}

function numberAt(sheet: Sheet, ref: string): number | null {
  const value = sheet[ref]?.v;
  return typeof value === 'number' ? value : null;
}

/** "Sweat Taille L  / 卫衣L" → "sweat taille l". */
export function normalizeHeader(value: CellValue): string {
  return String(value ?? '')
    .split('/')[0]
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

/** "Ménilmontant-30" → "MÉNILMONTANT"; "Parly-2" → "PARLY". */
export function normalizeStoreHeader(value: CellValue): string {
  return String(value ?? '')
    .replace(/-\s*\d+\s*$/, '')
    .replace(/\s+/g, ' ')
    .trim()
    .toUpperCase();
}

export function excelSerialToDate(serial: number): string {
  return new Date(EXCEL_EPOCH_MS + Math.round(serial) * DAY_MS)
    .toISOString()
    .slice(0, 10);
}

/** The `achat` sheet: 4-row blocks of header, date, total HT, quantity. */
export function readPurchases(sheet: Sheet): WorkbookPurchase[] {
  const purchases: WorkbookPurchase[] = [];
  ACHAT_BLOCK_ROWS.forEach((headerRow, block) => {
    const blockDate = ACHAT_COLUMNS.map((col) =>
      numberAt(sheet, `${col}${headerRow + 1}`),
    ).find((serial) => serial !== null);
    for (const col of ACHAT_COLUMNS) {
      const quantity = numberAt(sheet, `${col}${headerRow + 3}`);
      if (quantity === null || quantity === 0) continue;
      const serial = numberAt(sheet, `${col}${headerRow + 1}`) ?? blockDate;
      if (serial === undefined || serial === null) {
        throw new Error(`achat ${col}${headerRow + 1}: purchase without date`);
      }
      purchases.push({
        header: normalizeHeader(sheet[`${col}${headerRow}`]?.v ?? null),
        block,
        date: excelSerialToDate(serial),
        dateGuessed: numberAt(sheet, `${col}${headerRow + 1}`) === null,
        quantity,
        totalPriceHt: numberAt(sheet, `${col}${headerRow + 2}`),
      });
    }
  });
  return purchases;
}

/** Store columns of a month sheet: every header from column D, Total excluded. */
export function readStoreColumns(sheet: Sheet): Map<string, string> {
  const columns = new Map<string, string>();
  for (let i = 3; i < 30; i += 1) {
    const col = columnLetters(i);
    const header = sheet[`${col}${HEADER_ROW}`]?.v;
    if (header === undefined || header === null) continue;
    const store = normalizeStoreHeader(header);
    if (store === 'TOTAL') continue;
    columns.set(col, store);
  }
  return columns;
}

/** Non-zero store cells of rows 4-20 (row 12 is a subtotal, skipped). */
export function readMonthCells(sheet: Sheet): WorkbookCell[] {
  const cells: WorkbookCell[] = [];
  const columns = readStoreColumns(sheet);
  for (let row = MONTH_FIRST_ROW; row <= MONTH_LAST_ROW; row += 1) {
    if (row === MONTH_TOTAL_ROW) continue;
    for (const [col, storeHeader] of columns) {
      const value = numberAt(sheet, `${col}${row}`);
      if (value !== null && value !== 0) {
        cells.push({ row, storeHeader, value });
      }
    }
  }
  return cells;
}

/** Rows whose "Total" column differs from the recomputed store sum. */
export function findTotalMismatches(sheet: Sheet): MonthTotalMismatch[] {
  const columns = readStoreColumns(sheet);
  const totalCol = [...Array(30).keys()]
    .map(columnLetters)
    .find(
      (col) =>
        normalizeStoreHeader(sheet[`${col}${HEADER_ROW}`]?.v ?? null) ===
        'TOTAL',
    );
  if (!totalCol) return [];
  const mismatches: MonthTotalMismatch[] = [];
  for (let row = MONTH_FIRST_ROW; row <= MONTH_LAST_ROW; row += 1) {
    if (row === MONTH_TOTAL_ROW) continue;
    const recomputed = [...columns.entries()]
      .filter(([, store]) => store !== 'BUREAU')
      .reduce((sum, [col]) => sum + (numberAt(sheet, `${col}${row}`) ?? 0), 0);
    const sheetTotal = sheet[`${totalCol}${row}`]?.v ?? null;
    if ((typeof sheetTotal === 'number' ? sheetTotal : 0) !== recomputed) {
      mismatches.push({ row, recomputed, sheetTotal });
    }
  }
  return mismatches;
}
