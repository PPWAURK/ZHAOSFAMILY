import { buildUsage, splitByQuota } from './uniform-quota-math';

const TSHIRT = {
  id: 2,
  nameZh: '短袖',
  nameFr: 'T-shirt',
  perPerson: 2,
  productIds: ['218', '219'],
};
const ITEM_BY_PRODUCT = new Map([
  ['218', 2],
  ['219', 2],
]);

function line(productId: number, quantity: number, unitPrice = 6.5) {
  return {
    product: { id: BigInt(productId) },
    quantity,
    unitPrice,
    lineTotal: unitPrice * quantity,
  };
}

describe('buildUsage', () => {
  it('multiplies headcount, pieces per person and the multiplier', () => {
    const used = new Map([
      ['218', 20],
      ['219', 18],
    ]);

    expect(buildUsage(TSHIRT, 10, 2, used)).toEqual({
      itemId: 2,
      quota: 40,
      used: 38,
      remaining: 2,
    });
  });

  it('never reports a negative remainder', () => {
    const usage = buildUsage(TSHIRT, 1, 1, new Map([['218', 9]]));

    expect(usage).toMatchObject({ quota: 2, used: 9, remaining: 0 });
  });

  it('does not limit a store without headcount or a kind without figure', () => {
    const noHeadcount = buildUsage(TSHIRT, null, 2, new Map());
    const noFigure = buildUsage(
      { ...TSHIRT, perPerson: null },
      10,
      2,
      new Map(),
    );

    expect(noHeadcount).toMatchObject({ quota: null, remaining: null });
    expect(noFigure).toMatchObject({ quota: null, remaining: null });
  });

  it('treats zero pieces per person as everything above the quota', () => {
    const usage = buildUsage({ ...TSHIRT, perPerson: 0 }, 10, 2, new Map());

    expect(usage).toMatchObject({ quota: 0, remaining: 0 });
  });
});

describe('splitByQuota', () => {
  it('charges only the pieces above the quota twice the price', () => {
    const result = splitByQuota(
      [line(218, 5)],
      new Map([[2, 2]]),
      ITEM_BY_PRODUCT,
    );

    expect(result).toEqual([
      expect.objectContaining({ quantity: 2, unitPrice: 6.5, lineTotal: 13 }),
      expect.objectContaining({
        quantity: 3,
        unitPrice: 13,
        lineTotal: 39,
        overQuota: true,
      }),
    ]);
    expect(result[0].overQuota).toBeUndefined();
  });

  it('lets both sizes consume the same remainder, in order', () => {
    const result = splitByQuota(
      [line(218, 3), line(219, 3)],
      new Map([[2, 4]]),
      ITEM_BY_PRODUCT,
    );

    expect(
      result.map((r) => [Number(r.product.id), r.quantity, !!r.overQuota]),
    ).toEqual([
      [218, 3, false],
      [219, 1, false],
      [219, 2, true],
    ]);
  });

  it('leaves unlimited products and empty catalogue lines untouched', () => {
    const lines = [line(11, 50), line(218, 0)];

    expect(splitByQuota(lines, new Map([[2, 0]]), ITEM_BY_PRODUCT)).toEqual(
      lines,
    );
  });
});
