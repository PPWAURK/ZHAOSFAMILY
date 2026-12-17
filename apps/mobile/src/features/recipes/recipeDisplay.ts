import type { RecipeCardDetails, RecipeLocalizedText } from "@zhao/types";

import type { AuthLanguage } from "@/features/auth/authCopy";

export const CARD_INFO_KEYS = [
  "utilisation",
  "utensils",
  "allergens",
  "storageInService",
  "storageAfterService",
  "shelfLife",
] as const;

export type CardInfoKey = (typeof CARD_INFO_KEYS)[number];

export type CardInfoRow = { key: CardInfoKey; value: string };

export function getRecipeText(value: RecipeLocalizedText, language: AuthLanguage): string {
  return language === "zh" ? value.zh || value.fr : value.fr || value.zh;
}

/** Scaled amount for display; "" for as-needed ingredients stored as quantity 0. */
export function ingredientAmount(quantity: number, factor: number): string {
  if (quantity === 0) return "";
  const value = quantity * factor;
  return Number.isInteger(value) ? String(value) : value.toFixed(1);
}

/** Printed card fields that have a value, in a fixed order. */
export function cardInfoRows(
  details: RecipeCardDetails | null,
  language: AuthLanguage,
): CardInfoRow[] {
  if (!details) return [];

  return CARD_INFO_KEYS.flatMap((key) => {
    const value = getRecipeText(details[key], language).trim();
    return value ? [{ key, value }] : [];
  });
}
