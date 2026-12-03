import { MONTH_SHEETS, PRODUCTS, type ProductKey } from './import-config';
import { buildImportPlan, type PlanContext } from './import-plan';
import {
  excelSerialToDate,
  normalizeStoreHeader,
  readMonthCells,
  readPurchases,
  type Sheet,
  type Workbook,
} from './workbook';

function emptyMonths(): Record<string, Sheet> {
  return Object.fromEntries(MONTH_SHEETS.map((name) => [name, {}]));
}

const ACHAT: Sheet = {
  B2: { v: 'Carte de visite / 名片' },
  B3: { v: 46128 },
  B4: { v: 165 },
  B5: { v: 18 },
  D2: { v: 'Sweat Taille L  / 卫衣L' },
  D5: { v: 93 },
  N2: { v: 'Cartons HP / 包装盒' },
  N5: { v: 67.2 },
};

const AVRIL: Sheet = {
  D2: { v: 'CSM-18' },
  J2: { v: 'SGDP-45' },
  Q2: { v: 'Total' },
  J8: { v: 14 },
  D4: { v: 3 },
  D12: { v: 99 },
  D22: { v: 500 },
};

function context(platform: [string, number][] = []): PlanContext {
  const ids = new Map<ProductKey, string>(
    PRODUCTS.map((p, i) => [p.key, String(200 + i)]),
  );
  return {
    productIdByKey: ids,
    restaurantIdByStoreCode: new Map([
      [1, 1],
      [7, 7],
    ]),
    platformByCell: new Map(platform),
    manualByCell: new Map(),
    importDate: '2026-12-03',
  };
}

describe('workbook readers', () => {
  it('converts Excel serial dates', () => {
    expect(excelSerialToDate(46128)).toBe('2026-04-16');
  });

  it('strips the store suffix from month headers', () => {
    expect(normalizeStoreHeader('Ménilmontant-30')).toBe('MÉNILMONTANT');
    expect(normalizeStoreHeader('ST Boniface-30')).toBe('ST BONIFACE');
  });

  it('reads purchases by header and dates undated ones from the block', () => {
    const purchases = readPurchases(ACHAT);
    expect(purchases.map((p) => [p.header, p.quantity, p.dateGuessed])).toEqual(
      [
        ['carte de visite', 18, false],
        ['sweat taille l', 93, true],
        ['cartons hp', 67.2, true],
      ],
    );
    expect(purchases[0].totalPriceHt).toBe(165);
  });

  it('ignores the subtotal row and rows below 20', () => {
    expect(readMonthCells(AVRIL)).toEqual([
      { row: 4, storeHeader: 'CSM', value: 3 },
      { row: 8, storeHeader: 'SGDP', value: 14 },
    ]);
  });
});

describe('buildImportPlan', () => {
  const workbook: Workbook = {
    sheets: { achat: ACHAT, Base: {}, ...emptyMonths(), avril: AVRIL },
  };

  it('books only the part of a cell not already ordered on the platform', () => {
    const plan = buildImportPlan(
      workbook,
      context([['monthly:204:2026-04:7', 10]]),
    );
    const cell = plan.movements.find(
      (m) => m.dedupeKey === 'monthly:204:2026-04:7',
    );
    expect(cell).toMatchObject({
      delta: -4,
      source: 'monthly',
      restaurantId: 7,
    });
    expect(plan.conflicts).toEqual([]);
  });

  it('lists cells where the platform exceeds the workbook', () => {
    const plan = buildImportPlan(
      workbook,
      context([['monthly:204:2026-04:7', 16]]),
    );
    // The workbook wins: the cell gets a correction of +2.
    expect(
      plan.movements.find((m) => m.dedupeKey === 'monthly:204:2026-04:7')
        ?.delta,
    ).toBe(2);
    expect(plan.conflicts).toEqual([
      expect.objectContaining({
        productKey: 'tshirtL',
        workbook: 14,
        platform: 16,
      }),
    ]);
  });

  it('cancels platform orders in cells the workbook leaves empty', () => {
    const plan = buildImportPlan(
      workbook,
      context([
        ['monthly:200:2026-04:1', 3],
        ['monthly:200:2026-04:7', 2],
        ['monthly:200:2026-05:7', 5],
      ]),
    );
    const row = plan.movements.find(
      (m) => m.dedupeKey === 'monthly:200:2026-04:7',
    );
    expect(row?.delta).toBe(2);
    // May is after the last filled month sheet: left alone.
    expect(
      plan.movements.some((m) => m.dedupeKey === 'monthly:200:2026-05:7'),
    ).toBe(false);
  });

  it('converts units to pieces and uses stable dedupe keys', () => {
    const plan = buildImportPlan(workbook, context());
    const carton = plan.movements.find(
      (m) => m.productKey === 'carton' && m.source === 'purchase',
    );
    expect(carton?.delta).toBe(1680);
    const bouchonOpening = plan.movements.find(
      (m) => m.productKey === 'bouchon' && m.source === 'opening',
    );
    expect(bouchonOpening?.delta).toBe(600);
    const again = buildImportPlan(workbook, context());
    expect(again.movements.map((m) => m.dedupeKey)).toEqual(
      plan.movements.map((m) => m.dedupeKey),
    );
  });
});
