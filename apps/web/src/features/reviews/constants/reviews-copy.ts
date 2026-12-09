import { COPY_FR } from "./reviews-copy.fr";
import { COPY_ZH, type ReviewsCopy } from "./reviews-copy.zh";

export type ReviewsLang = "zh" | "fr";

export type { ReviewsCopy };

// The dashboard language switch also offers "en"; this feature ships zh/fr only and
// falls back to French for English.
export const REVIEWS_COPY: Record<ReviewsLang, ReviewsCopy> = { zh: COPY_ZH, fr: COPY_FR };

export function resolveReviewsLang(preferred: string): ReviewsLang {
  return preferred === "zh" ? "zh" : "fr";
}
