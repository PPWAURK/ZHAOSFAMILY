import { categoryForPage } from './card-categories';
import { normalizeCard, parseQuantity, type RawCard } from './card-plan';

const pair = (zh = '', fr = '') => ({ zh, fr });

function rawCard(overrides: Partial<RawCard> = {}): RawCard {
  return {
    sourcePage: 1,
    sourceIndex: 1,
    name: pair('麻椒油', 'Huile de poivre vert'),
    utilisation: pair('砂锅', 'Pot en terre'),
    utensils: pair(),
    allergens: pair(),
    storageInService: pair('常温', 'Ambiante'),
    storageAfterService: pair(),
    shelfLife: pair('14天', '14 jours'),
    ingredients: [
      { name: pair('麻椒粉', 'Poudre'), quantity: '200g', sortOrder: 1 },
      { name: pair('油', 'Huile'), quantity: '2L', sortOrder: 2 },
    ],
    steps: [{ instruction: pair('倒入', 'Verser'), sortOrder: 1 }],
    note: pair('用测温枪', 'Thermomètre'),
    uncertain: [],
    ...overrides,
  };
}

describe('categoryForPage', () => {
  it.each([
    [1, 'sauce_base'],
    [8, 'sauce_base'],
    [9, 'sauce_bun'],
    [16, 'sauce_cold_hot_starter'],
    [26, 'sauce_rice'],
    [27, 'semi_base'],
    [49, 'semi_noodle'],
    [72, 'semi_drink'],
  ])('maps page %i to %s', (page, code) => {
    expect(categoryForPage(page).code).toBe(code);
  });

  it('throws for a page outside the document', () => {
    expect(() => categoryForPage(73)).toThrow(/page 73/);
  });
});

describe('parseQuantity', () => {
  it('parses a plain amount with a short unit', () => {
    expect(parseQuantity('200g')).toEqual({
      quantity: 200,
      unit: 'g',
      rawQuantity: null,
    });
  });

  it('parses decimals and comma decimals', () => {
    expect(parseQuantity('1,5 L').quantity).toBe(1.5);
  });

  it('keeps the raw text for compound quantities', () => {
    expect(parseQuantity('6 pots (1 pot/220g)')).toEqual({
      quantity: 6,
      unit: 'pots (1 pot/220g)',
      rawQuantity: '6 pots (1 pot/220g)',
    });
  });

  it('parses a leading fraction', () => {
    expect(parseQuantity('1/2 sachet/950g').quantity).toBe(0.5);
  });

  it('stores non-numeric quantities as zero with the text as unit', () => {
    expect(parseQuantity('Selon besoin')).toEqual({
      quantity: 0,
      unit: 'Selon besoin',
      rawQuantity: 'Selon besoin',
    });
  });

  it('truncates the unit to the column width but keeps the raw text', () => {
    const raw = `3 ${'x'.repeat(60)}`;
    const parsed = parseQuantity(raw);
    expect(parsed.unit).toHaveLength(30);
    expect(parsed.rawQuantity).toBe(raw);
  });
});

describe('normalizeCard', () => {
  it('builds a stable source key and the category from the page', () => {
    const plan = normalizeCard(rawCard({ sourcePage: 9, sourceIndex: 1 }));
    expect(plan.sourceKey).toBe('mep-2026-10-p9-1');
    expect(plan.category.code).toBe('sauce_bun');
  });

  it('maps ingredients and keeps card details', () => {
    const plan = normalizeCard(rawCard());
    expect(plan.ingredients.map((i) => i.quantity)).toEqual([200, 2]);
    expect(plan.cardDetails.shelfLife).toEqual(pair('14天', '14 jours'));
    expect(plan.note).toEqual(pair('用测温枪', 'Thermomètre'));
  });

  it('pairs steps by index when zh and fr come as separate entries', () => {
    const plan = normalizeCard(
      rawCard({
        steps: [
          { instruction: pair('1. 加热'), sortOrder: 1 },
          { instruction: pair('2. 搅拌'), sortOrder: 2 },
          { instruction: pair('', '1. Chauffer'), sortOrder: 3 },
          { instruction: pair('', '2. Mélanger'), sortOrder: 4 },
        ],
      }),
    );
    expect(plan.steps).toEqual([
      { instruction: '加热', instructionFr: 'Chauffer', sortOrder: 1 },
      { instruction: '搅拌', instructionFr: 'Mélanger', sortOrder: 2 },
    ]);
    expect(plan.warnings).toEqual([]);
  });

  it('warns when zh and fr step counts differ', () => {
    const plan = normalizeCard(
      rawCard({
        steps: [
          { instruction: pair('一'), sortOrder: 1 },
          { instruction: pair('二'), sortOrder: 2 },
          { instruction: pair('', 'Un'), sortOrder: 3 },
        ],
      }),
    );
    expect(plan.steps).toHaveLength(2);
    expect(plan.warnings.join(' ')).toMatch(/steps/);
  });

  it('prefixes variant ingredients once', () => {
    const plan = normalizeCard(
      rawCard({
        ingredients: [
          {
            name: pair('糖', 'Sucre'),
            quantity: '10g',
            sortOrder: 1,
            variant: 'Plan B',
          },
          {
            name: pair('[Plan B] 盐', '[Plan B] Sel'),
            quantity: '1g',
            sortOrder: 2,
          },
        ],
      }),
    );
    expect(plan.ingredients[0].name).toBe('[Plan B] 糖');
    expect(plan.ingredients[1].name).toBe('[Plan B] 盐');
  });

  it('appends an alternate version to both languages with its label', () => {
    const plan = normalizeCard(
      rawCard({
        steps: [{ instruction: pair('主', 'Principal'), sortOrder: 1 }],
        alternateVersion: {
          nameZh: '料理机版本',
          nameFr: 'Version saucière',
          steps: [{ instruction: pair('机器', 'Machine') }],
        },
      }),
    );
    expect(plan.steps[1]).toEqual({
      instruction: '[料理机版本] 机器',
      instructionFr: '[Version saucière] Machine',
      sortOrder: 2,
    });
    expect(plan.warnings).toEqual([]);
  });

  it('carries uncertain fields as warnings', () => {
    const plan = normalizeCard(rawCard({ uncertain: ['allergens'] }));
    expect(plan.warnings).toContain('uncertain: allergens');
  });

  it('rejects a card without a Chinese name', () => {
    expect(() => normalizeCard(rawCard({ name: pair('', 'X') }))).toThrow(
      /name/,
    );
  });
});
