import { foldMarketingYear } from './inventory-marketing-year';

describe('foldMarketingYear', () => {
  it('sums the same item across months and prices each month on its own', () => {
    const rows = foldMarketingYear([
      {
        name: 'Affiche A5',
        priceMode: 'total',
        price: 95,
        quantities: [
          { restaurantId: 1, quantity: 10 },
          { restaurantId: 2, quantity: 5 },
        ],
      },
      {
        name: 'Affiche A5',
        priceMode: 'unit',
        price: 0.5,
        quantities: [{ restaurantId: 1, quantity: 40 }],
      },
    ]);

    expect(rows).toEqual([
      {
        name: 'Affiche A5',
        quantities: { 1: 50, 2: 5 },
        totalQuantity: 55,
        cost: 115,
      },
    ]);
  });

  it('counts no cost for an item without a price and keeps its quantities', () => {
    const [row] = foldMarketingYear([
      {
        name: 'google mail',
        priceMode: 'unit',
        price: null,
        quantities: [{ restaurantId: 3, quantity: 1 }],
      },
    ]);

    expect(row).toMatchObject({
      cost: 0,
      totalQuantity: 1,
      quantities: { 3: 1 },
    });
  });

  it('rounds the cost to cents', () => {
    const [row] = foldMarketingYear([
      {
        name: 'Menu',
        priceMode: 'unit',
        price: 0.1,
        quantities: [{ restaurantId: 1, quantity: 3 }],
      },
      {
        name: 'Menu',
        priceMode: 'unit',
        price: 0.2,
        quantities: [{ restaurantId: 1, quantity: 3 }],
      },
    ]);

    expect(row.cost).toBe(0.9);
  });
});
