import type { GoogleReviewCategory } from "@zhao/types";

/** Category colours: warm reds/oranges for service-side issues, cool tones for facilities. */
export const CATEGORY_COLORS: Record<GoogleReviewCategory, string> = {
  SERVICE: "#c11616",
  AMBIANCE: "#d9822b",
  QUALITE: "#e0b43a",
  HYGIENE: "#5b8c5a",
  SECURITE_ALIMENTAIRE: "#2f6f8f",
  INDISPONIBLE: "#9b9382",
};

/** 1★ … 5★, deep red to green. */
export const STAR_COLORS = ["#8c1414", "#c11616", "#e0b43a", "#9bbf8a", "#3f8a52"] as const;

export const TONE_COLORS = {
  green: "#2f8a4e",
  yellow: "#d9a22b",
  red: "#c11616",
  none: "#b9b3a6",
} as const;

/** Distinct hues for highlighting a handful of stores at once. */
export const STORE_PALETTE = [
  "#c11616",
  "#2f6f8f",
  "#d9822b",
  "#5b8c5a",
  "#7a4d9c",
  "#b0436b",
  "#3a7d7d",
  "#8a6500",
  "#4b5fa8",
  "#a35a2c",
  "#58763a",
  "#8c1414",
  "#6c6c6c",
] as const;
