/** Batch tag shared by every imported card's source_key (see card-plan.ts). */
export const CARD_PDF_BATCH = 'mep-2026-10';
export const CARD_PDF_PAGE_COUNT = 72;

/**
 * Card whose recipe predates source_key (imported by hand) so it has no key
 * to match on. Keyed by printed page number; matched on the recipe name.
 */
export const LEGACY_CARD_PAGE_RECIPES: Readonly<Record<number, string>> = {
  22: '浓缩柚子糖浆',
};

export type CardPdfRecipe = {
  id: number;
  name: string;
  sourceKey: string | null;
};

export type CardPdfLink = {
  recipeId: number;
  page: number;
};

const SOURCE_KEY_PATTERN = new RegExp(`^${CARD_PDF_BATCH}-p(\\d+)-\\d+$`);

function padPage(page: number): string {
  return String(page).padStart(2, '0');
}

export function cardPdfFileName(page: number): string {
  return `page-${padPage(page)}.pdf`;
}

export function cardPdfObjectKey(page: number): string {
  return `recipe-cards/${CARD_PDF_BATCH}/${cardPdfFileName(page)}`;
}

export function pageFromSourceKey(sourceKey: string | null): number | null {
  const match = sourceKey ? SOURCE_KEY_PATTERN.exec(sourceKey) : null;
  return match ? Number(match[1]) : null;
}

export function planCardPdfLinks(
  recipes: readonly CardPdfRecipe[],
): CardPdfLink[] {
  const byKey = recipes.flatMap((recipe) => {
    const page = pageFromSourceKey(recipe.sourceKey);
    return page === null ? [] : [{ recipeId: recipe.id, page }];
  });

  const legacy = Object.entries(LEGACY_CARD_PAGE_RECIPES).flatMap(
    ([page, name]) => {
      const match = recipes.find(
        (recipe) => recipe.sourceKey === null && recipe.name === name,
      );
      return match ? [{ recipeId: match.id, page: Number(page) }] : [];
    },
  );

  return [...byKey, ...legacy];
}
