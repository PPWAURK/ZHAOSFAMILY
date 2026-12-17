import { NotFoundException } from '@nestjs/common';
import type { MediaFile } from '../media/media.service';
import { RecipeCardsService } from './recipe-cards.service';
import { RecipesService } from './recipes.service';

const manager = { id: 1, jobRole: 'store-manager', permissions: [] };
const employee = { id: 2, jobRole: 'cook', permissions: [] };

function cardRecord(overrides: Record<string, unknown> = {}) {
  return {
    id: 7,
    name: '预调芝麻酱汁',
    nameFr: 'Sauce sésame',
    categoryId: 3,
    status: 'published',
    cardPdfObjectKey: 'recipe-cards/mep-2026-10/page-02.pdf',
    cardDetails: { sourcePage: 2 },
    ...overrides,
  };
}

type FindManyQuery = { where: Record<string, unknown> };

function findManyQuery(prisma: {
  recipe: { findMany: jest.Mock };
}): FindManyQuery {
  return (prisma.recipe.findMany.mock.calls[0] as [FindManyQuery])[0];
}

function setup() {
  const prisma = {
    recipe: {
      findMany: jest.fn().mockResolvedValue([]),
      findFirst: jest.fn().mockResolvedValue(null),
    },
  };
  const media = {
    getFile: jest.fn(),
  };
  const recipes = new RecipesService(prisma as never);
  const service = new RecipeCardsService(
    prisma as never,
    recipes,
    media as never,
  );

  return { prisma, media, service };
}

describe('RecipeCardsService.listCards', () => {
  it('lists only recipes that have a card PDF, for the requested category', async () => {
    // Arrange
    const { prisma, service } = setup();

    // Act
    await service.listCards(manager, 3);

    // Assert
    expect(findManyQuery(prisma).where).toMatchObject({
      categoryId: 3,
      cardPdfObjectKey: { not: null },
    });
  });

  it('returns cards sorted by their printed page number', async () => {
    // Arrange
    const { prisma, service } = setup();
    prisma.recipe.findMany.mockResolvedValue([
      cardRecord({ id: 9, cardDetails: { sourcePage: 30 } }),
      cardRecord({ id: 8, cardDetails: { sourcePage: 4 } }),
      cardRecord({ id: 10, cardDetails: null }),
    ]);

    // Act
    const items = await service.listCards(manager);

    // Assert
    expect(items.map((item) => item.id)).toEqual([8, 9, 10]);
    expect(items[0]).toEqual({
      id: 8,
      name: '预调芝麻酱汁',
      nameFr: 'Sauce sésame',
      categoryId: 3,
      sourcePage: 4,
      status: 'published',
    });
  });

  it('limits employees to published recipes for their job role', async () => {
    // Arrange
    const { prisma, service } = setup();

    // Act
    await service.listCards(employee);

    // Assert
    expect(findManyQuery(prisma).where).toMatchObject({
      status: 'published',
      jobRoles: { some: { jobRole: { in: ['cook'] } } },
    });
  });
});

describe('RecipeCardsService.getCardPdf', () => {
  it('throws not found when the recipe is not visible or has no card', async () => {
    // Arrange
    const { service } = setup();

    // Act & Assert
    await expect(service.getCardPdf(employee, 7)).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });

  it('streams the stored PDF of a visible recipe', async () => {
    // Arrange
    const { prisma, media, service } = setup();
    const file: MediaFile = {
      stream: {} as never,
      mimeType: 'application/pdf',
      size: 1024,
    };
    prisma.recipe.findFirst.mockResolvedValue(cardRecord());
    media.getFile.mockResolvedValue(file);

    // Act
    const result = await service.getCardPdf(manager, 7);

    // Assert
    expect(media.getFile).toHaveBeenCalledWith(
      'recipe-cards/mep-2026-10/page-02.pdf',
    );
    expect(result).toBe(file);
  });
});
