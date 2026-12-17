import { BadRequestException } from '@nestjs/common';
import { RecipesService } from './recipes.service';

const manager = { id: 1, jobRole: 'store-manager', permissions: [] };

function recipeRecord(overrides: Record<string, unknown> = {}) {
  return {
    id: 7,
    name: '馍酱',
    nameFr: null,
    category: '馍类酱汁',
    categoryFr: 'Sauces pour mo',
    categoryId: 3,
    cardDetails: {
      utilisation: { zh: '肉夹馍', fr: 'Mo' },
      utensils: { zh: '盆', fr: 'Bol' },
      allergens: { zh: '', fr: '' },
      storageInService: { zh: '常温', fr: 'Ambiante' },
      storageAfterService: { zh: '冷藏', fr: 'Frigo' },
      shelfLife: { zh: '3天', fr: '3 jours' },
      sourcePage: 9,
    },
    tags: null,
    servings: 1,
    preparationMinutes: 0,
    cookingMinutes: 0,
    coverImageUrl: null,
    finishedImageUrl: null,
    note: null,
    noteFr: null,
    status: 'draft',
    createdAt: new Date('2026-12-17T10:00:00Z'),
    updatedAt: new Date('2026-12-17T10:00:00Z'),
    jobRoles: [],
    ingredients: [
      {
        id: 1,
        name: '酱',
        nameFr: null,
        quantity: '6',
        unit: 'pots (1 pot/220g)',
        unitFr: null,
        rawQuantity: '6 pots (1 pot/220g)',
        sortOrder: 0,
      },
    ],
    steps: [],
    ...overrides,
  };
}

type UpdateCall = {
  data: Record<string, unknown> & {
    ingredients?: { create: Array<{ rawQuantity: string | null }> };
  };
};

describe('RecipesService categories and card details', () => {
  const recipe = {
    findMany: jest.fn(),
    findFirst: jest.fn(),
    findUnique: jest.fn(),
    update: jest.fn(),
  };
  const recipeCategory = { findMany: jest.fn(), findUnique: jest.fn() };
  const service = new RecipesService({ recipe, recipeCategory } as never);

  function lastUpdate(): UpdateCall {
    return (recipe.update.mock.calls as unknown[][])[0][0] as UpdateCall;
  }

  beforeEach(() => {
    Object.values(recipe).forEach((fn) => fn.mockReset());
    Object.values(recipeCategory).forEach((fn) => fn.mockReset());
    recipe.findMany.mockResolvedValue([]);
    recipe.findUnique.mockResolvedValue({ id: 7 });
    recipe.update.mockResolvedValue(recipeRecord());
  });

  it('filters the list by category id', async () => {
    await service.list(manager, { categoryId: 3 });

    expect(recipe.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { categoryId: 3 } }),
    );
  });

  it('exposes category id, card details and the raw quantity', async () => {
    recipe.findFirst.mockResolvedValue(recipeRecord());

    const item = await service.get(manager, 7);

    expect(item.categoryId).toBe(3);
    expect(item.cardDetails?.shelfLife).toEqual({ zh: '3天', fr: '3 jours' });
    expect(item.ingredients[0].rawQuantity).toBe('6 pots (1 pot/220g)');
  });

  it('returns null card details when the stored JSON is malformed', async () => {
    recipe.findFirst.mockResolvedValue(recipeRecord({ cardDetails: [1, 2] }));

    expect((await service.get(manager, 7)).cardDetails).toBeNull();
  });

  it('takes the category text from the table when a category id is given', async () => {
    recipeCategory.findUnique.mockResolvedValue({
      id: 3,
      nameZh: '馍类酱汁',
      nameFr: 'Sauces pour mo',
    });

    await service.update(manager, 7, { categoryId: 3 });

    expect(lastUpdate().data).toMatchObject({
      category: '馍类酱汁',
      categoryFr: 'Sauces pour mo',
      categoryId: 3,
    });
  });

  it('clears the category id when only free text is sent', async () => {
    await service.update(manager, 7, {
      category: { zh: '其他', fr: 'Autre' },
    });

    expect(lastUpdate().data).toMatchObject({
      category: '其他',
      categoryId: null,
    });
  });

  it('rejects an unknown category id', async () => {
    recipeCategory.findUnique.mockResolvedValue(null);

    await expect(
      service.update(manager, 7, { categoryId: 99 }),
    ).rejects.toThrow(BadRequestException);
    expect(recipe.update).not.toHaveBeenCalled();
  });

  it('keeps the raw quantity when ingredients are rewritten', async () => {
    await service.update(manager, 7, {
      ingredients: [
        {
          name: { zh: '酱', fr: 'Sauce' },
          quantity: 6,
          unit: { zh: 'pots', fr: 'pots' },
          rawQuantity: '6 pots (1 pot/220g)',
        },
      ],
    });

    expect(lastUpdate().data.ingredients?.create[0].rawQuantity).toBe(
      '6 pots (1 pot/220g)',
    );
  });

  it('lists the active categories in order', async () => {
    recipeCategory.findMany.mockResolvedValue([
      {
        id: 3,
        code: 'sauce_bun',
        nameZh: '馍类酱汁',
        nameFr: 'Sauces pour mo',
      },
    ]);

    expect(await service.listCategories()).toEqual([
      {
        id: 3,
        code: 'sauce_bun',
        name: { zh: '馍类酱汁', fr: 'Sauces pour mo' },
      },
    ]);
    expect(recipeCategory.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { isActive: true },
        orderBy: [{ sortOrder: 'asc' }, { id: 'asc' }],
      }),
    );
  });
});
