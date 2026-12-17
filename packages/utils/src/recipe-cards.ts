// Pure helpers for browsing recipe cards (printed PDF pages). Shared by web and
// mobile; typed structurally so they do not depend on the API contract package.

export type RecipeCardLanguage = "zh" | "en" | "fr";

export type RecipeCardLike = {
  id: number;
  /** Chinese name. */
  name: string;
  nameFr: string | null;
  categoryId: number | null;
  /** Printed page number in the source PDF. */
  sourcePage: number | null;
};

export type CardCountByCategory = Record<number, number>;

export type AdjacentCards<T extends RecipeCardLike = RecipeCardLike> = {
  previous: T | null;
  next: T | null;
  /** 1-based position of the card in the list. */
  position: number;
  total: number;
};

/** Number of printed cards per category; uncategorised cards are not counted. */
export function countPagesByCategory(cards: readonly RecipeCardLike[]): CardCountByCategory {
  return cards.reduce<CardCountByCategory>((counts, card) => {
    if (card.categoryId === null) return counts;
    return { ...counts, [card.categoryId]: (counts[card.categoryId] ?? 0) + 1 };
  }, {});
}

/** Chinese name in Chinese; French name elsewhere, falling back to Chinese. */
export function cardTitle(card: RecipeCardLike, language: RecipeCardLanguage): string {
  if (language === "zh") return card.name;
  return card.nameFr || card.name;
}

export function pageLabel(page: number | null, language: RecipeCardLanguage): string {
  if (page === null) return "";
  return language === "zh" ? `第 ${page} 页` : `p. ${page}`;
}

/** The name in the other language, shown smaller under the title. */
export function cardSubtitle(card: RecipeCardLike, language: RecipeCardLanguage): string {
  const title = cardTitle(card, language);
  const other = language === "zh" ? (card.nameFr ?? "") : card.name;
  return other && other !== title ? other : "";
}

function normalizeSearchText(text: string): string {
  return text.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
}

function matchesToken(card: RecipeCardLike, token: string): boolean {
  // Digits mean a page number: exact, so "2" does not match pages 12 and 22.
  if (/^\d+$/.test(token) && String(card.sourcePage) === token) return true;
  return normalizeSearchText(`${card.name} ${card.nameFr ?? ""}`).includes(token);
}

/** Cards whose names (either language) or page match every word typed. */
export function filterCards<T extends RecipeCardLike>(cards: readonly T[], query: string): T[] {
  const tokens = normalizeSearchText(query).split(/\s+/).filter(Boolean);
  if (tokens.length === 0) return [...cards];
  return cards.filter((card) => tokens.every((token) => matchesToken(card, token)));
}

export function adjacentCards<T extends RecipeCardLike>(
  cards: readonly T[],
  cardId: number,
): AdjacentCards<T> | null {
  const index = cards.findIndex((card) => card.id === cardId);
  if (index === -1) return null;
  return {
    previous: cards[index - 1] ?? null,
    next: cards[index + 1] ?? null,
    position: index + 1,
    total: cards.length,
  };
}
