import type { Sheet } from '../inventory-import/workbook';
import { planMarketingMonth } from './marketing-plan';

const STORES = new Map([
  [1, 101],
  [2, 102],
]);

function sheet(
  cells: Record<string, string | number | [number, string]>,
): Sheet {
  const header = { D2: 'CSM-18', E2: 'GB-45' };
  return Object.fromEntries(
    Object.entries({ ...header, ...cells }).map(([ref, value]) => [
      ref,
      typeof value === 'object' ? { v: value[0], f: value[1] } : { v: value },
    ]),
  );
}

describe('planMarketingMonth', () => {
  it('reads the advertising fees and an invoice total split by quantity', () => {
    const plan = planMarketingMonth(
      '2026-05',
      sheet({
        D22: 250,
        E22: [254.23, '150+104.23'],
        A23: '菜单 Affiche A5 ',
        C23: [0.2245862884, '95/Q23'],
        D23: 18,
        E23: 405,
      }),
      STORES,
    );

    expect(plan.adFees).toEqual([
      { restaurantId: 101, amount: 250 },
      { restaurantId: 102, amount: 254.23 },
    ]);
    expect(plan.items).toEqual([
      {
        name: '菜单 Affiche A5',
        priceMode: 'total',
        price: 95,
        quantities: [
          { restaurantId: 101, quantity: 18 },
          { restaurantId: 102, quantity: 405 },
        ],
      },
    ]);
  });

  it('keeps unit prices, text prices and items without a price', () => {
    const plan = planMarketingMonth(
      '2026-10',
      sheet({
        A23: 'Plaque',
        C23: '12.48 €',
        D23: 6,
        A24: 'google mail',
        C24: '?',
        E24: 1,
        A25: 'Menu FR',
        C25: [1.365079365, '430/R25'],
        D25: 15,
        A26: 'Template without quantity',
        B30: 'Prix total',
        D30: 99,
      }),
      STORES,
    );

    expect(plan.items.map((i) => [i.name, i.priceMode, i.price])).toEqual([
      ['Plaque', 'unit', 12.48],
      ['google mail', 'unit', null],
      ['Menu FR', 'unit', 1.365079],
    ]);
    expect(plan.sheetTotals).toEqual([{ restaurantId: 101, amount: 99 }]);
  });

  it('applies a shared price to rows that leave it blank', () => {
    const plan = planMarketingMonth(
      '2026-06',
      sheet({ A25: 'Menu FR', C25: 1.5, D25: 1, A26: 'Menu EN', D26: 2 }),
      STORES,
      { 26: 25 },
    );

    expect(plan.items[1]).toMatchObject({ name: 'Menu EN', price: 1.5 });
  });
});
