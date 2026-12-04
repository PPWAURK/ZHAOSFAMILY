/**
 * Pure reader of the marketing rows (22 and below) of the monthly sheets:
 * row 22 holds each store's advertising fee, the rows under it the printed
 * items with a unit price in column C and one quantity per store.
 */
import { STORE_CODES } from '../inventory-import/import-config';
import { normalizeStoreHeader, type Sheet } from '../inventory-import/workbook';

export type StoreAmount = { restaurantId: number; amount: number };

export type PlannedItem = {
  name: string;
  priceMode: 'unit' | 'total';
  price: number | null;
  quantities: { restaurantId: number; quantity: number }[];
};

export type MarketingPlan = {
  month: string;
  adFees: StoreAmount[];
  items: PlannedItem[];
  /** The workbook's own "Prix total" row, to check the computed totals. */
  sheetTotals: StoreAmount[];
};

/** Rows that reuse another row's price, per item row. */
export type SharedPrices = Record<number, number>;

const AD_FEE_ROW = 22;
const HEADER_ROW = 2;
const STORE_COLUMNS = 'DEFGHIJKLMNOP'.split('');
const TOTAL_LABEL = 'prix total';

type Column = { letter: string; restaurantId: number };

function storeColumns(
  sheet: Sheet,
  restaurantIdByStoreCode: ReadonlyMap<number, number>,
): Column[] {
  return STORE_COLUMNS.flatMap((letter) => {
    const header = normalizeStoreHeader(
      sheet[`${letter}${HEADER_ROW}`]?.v ?? null,
    );
    if (!header) return [];
    const restaurantId = restaurantIdByStoreCode.get(STORE_CODES[header]);
    if (restaurantId === undefined) {
      throw new Error(`Unknown store column "${header}"`);
    }
    return [{ letter, restaurantId }];
  });
}

function rowNumbers(sheet: Sheet, columns: Column[], row: number) {
  return columns.flatMap(({ letter, restaurantId }) => {
    const value = sheet[`${letter}${row}`]?.v;
    return typeof value === 'number' && value > 0
      ? [{ restaurantId, value }]
      : [];
  });
}

function toAmounts(
  sheet: Sheet,
  columns: Column[],
  row: number,
): StoreAmount[] {
  return rowNumbers(sheet, columns, row).map(({ restaurantId, value }) => ({
    restaurantId,
    amount: Math.round(value * 100) / 100,
  }));
}

/** "=95/Q23" on row 23 means: invoice of 95 split over the row's quantity. */
function invoiceTotalOf(
  formula: string | undefined,
  row: number,
): number | null {
  const pattern = new RegExp(
    `^(\\d+(?:\\.\\d+)?)/(?:sum\\(D${row}:P${row}\\)|Q${row})$`,
    'i',
  );
  const match = formula?.replace(/\s/g, '').match(pattern);
  return match ? Number(match[1]) : null;
}

function priceOf(
  sheet: Sheet,
  row: number,
): Pick<PlannedItem, 'priceMode' | 'price'> {
  const cell = sheet[`C${row}`];
  const total = invoiceTotalOf(cell?.f, row);
  if (total !== null) return { priceMode: 'total', price: total };
  const text = String(cell?.v ?? '')
    .replace(/[€\s]/g, '')
    .replace(',', '.');
  const unit = text === '' ? NaN : Number(text);
  return {
    priceMode: 'unit',
    price: Number.isFinite(unit) ? Math.round(unit * 1e6) / 1e6 : null,
  };
}

function lastRow(sheet: Sheet): number {
  return Math.max(
    0,
    ...Object.keys(sheet).map((ref) => Number(ref.replace(/^[A-Z]+/, ''))),
  );
}

function planItems(
  sheet: Sheet,
  columns: Column[],
  shared: SharedPrices,
): PlannedItem[] {
  const items: PlannedItem[] = [];
  for (let row = AD_FEE_ROW + 1; row <= lastRow(sheet); row += 1) {
    const name = String(sheet[`A${row}`]?.v ?? '')
      .replace(/\s+/g, ' ')
      .trim();
    const quantities = rowNumbers(sheet, columns, row).map((q) => ({
      restaurantId: q.restaurantId,
      quantity: Math.round(q.value),
    }));
    if (!name || quantities.length === 0) continue;
    const copies = items.filter(
      (i) => i.name.replace(/ \(\d+\)$/, '') === name,
    ).length;
    items.push({
      name: copies > 0 ? `${name} (${copies + 1})` : name,
      ...priceOf(sheet, shared[row] ?? row),
      quantities,
    });
  }
  return items;
}

function sheetTotalRow(sheet: Sheet): number | null {
  const ref = Object.keys(sheet).find(
    (key) =>
      key.startsWith('B') &&
      String(sheet[key].v ?? '')
        .trim()
        .toLowerCase() === TOTAL_LABEL,
  );
  return ref ? Number(ref.slice(1)) : null;
}

export function planMarketingMonth(
  month: string,
  sheet: Sheet,
  restaurantIdByStoreCode: ReadonlyMap<number, number>,
  shared: SharedPrices = {},
): MarketingPlan {
  const columns = storeColumns(sheet, restaurantIdByStoreCode);
  const totalRow = sheetTotalRow(sheet);
  return {
    month,
    adFees: toAmounts(sheet, columns, AD_FEE_ROW),
    items: planItems(sheet, columns, shared),
    sheetTotals: totalRow === null ? [] : toAmounts(sheet, columns, totalRow),
  };
}
