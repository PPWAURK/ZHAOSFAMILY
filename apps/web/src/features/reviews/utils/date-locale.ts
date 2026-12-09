import type { ReviewsLang } from "../constants/reviews-copy";

const LOCALES: Record<ReviewsLang, string> = { zh: "zh-CN", fr: "fr-FR" };

export function dateLocale(lang: ReviewsLang): string {
  return LOCALES[lang];
}
