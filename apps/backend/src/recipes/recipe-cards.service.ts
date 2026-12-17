import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { MediaFile, MediaService } from '../media/media.service';
import { RecipeActor, RecipeCardPageItem } from './recipes.types';
import { RecipesService } from './recipes.service';

type CardRecord = {
  id: number;
  name: string;
  nameFr: string | null;
  categoryId: number | null;
  status: RecipeCardPageItem['status'];
  cardDetails: unknown;
};

const CARD_PDF_NOT_NULL = { not: null } as const;

// The printed page number lives in the card details JSON; cards without one
// sort last, then by id so the order is stable.
function readSourcePage(cardDetails: unknown): number | null {
  if (!cardDetails || typeof cardDetails !== 'object') {
    return null;
  }
  const page = (cardDetails as { sourcePage?: unknown }).sourcePage;
  return typeof page === 'number' ? page : null;
}

function toCardPageItem(record: CardRecord): RecipeCardPageItem {
  return {
    id: record.id,
    name: record.name,
    nameFr: record.nameFr,
    categoryId: record.categoryId,
    sourcePage: readSourcePage(record.cardDetails),
    status: record.status,
  };
}

function comparePages(a: RecipeCardPageItem, b: RecipeCardPageItem): number {
  const pageA = a.sourcePage ?? Number.MAX_SAFE_INTEGER;
  const pageB = b.sourcePage ?? Number.MAX_SAFE_INTEGER;
  return pageA - pageB || a.id - b.id;
}

@Injectable()
export class RecipeCardsService {
  constructor(
    private readonly prismaService: PrismaService,
    private readonly recipesService: RecipesService,
    private readonly mediaService: MediaService,
  ) {}

  async listCards(
    actor: RecipeActor,
    categoryId?: number,
  ): Promise<RecipeCardPageItem[]> {
    const records = (await this.prismaService.recipe.findMany({
      where: {
        ...this.recipesService.buildVisibilityWhere(actor),
        cardPdfObjectKey: CARD_PDF_NOT_NULL,
        ...(categoryId !== undefined ? { categoryId } : {}),
      },
      select: {
        id: true,
        name: true,
        nameFr: true,
        categoryId: true,
        status: true,
        cardDetails: true,
      },
    })) as CardRecord[];

    return records.map(toCardPageItem).sort(comparePages);
  }

  async getCardPdf(actor: RecipeActor, id: number): Promise<MediaFile> {
    const record = await this.prismaService.recipe.findFirst({
      where: {
        ...this.recipesService.buildVisibilityWhere(actor),
        id,
        cardPdfObjectKey: CARD_PDF_NOT_NULL,
      },
      select: { cardPdfObjectKey: true },
    });

    if (!record?.cardPdfObjectKey) {
      throw new NotFoundException('RECIPE_CARD_NOT_FOUND');
    }

    return this.mediaService.getFile(record.cardPdfObjectKey);
  }
}
