// Business rules that lived in Lark formulas and in the n8n feedback step.
import {
  GOOGLE_REVIEW_CATEGORIES,
  type GoogleReviewCategory,
} from './google-reviews.types';

export const NEGATIVE_RATING_MAX = 3;
export const MAX_REVIEW_CATEGORIES = 3;
const CASE_SCORE_CAP = 3;
const CASE_SCORE_PER_CASE = 0.5;
const CASE_MINIMUM = 2;
const CASE_SHORTFALL_PENALTY = 1;

/** Lark formula: MIN(3, case_count × 0.5), minus 1 when case_count < 2 (empty counts as 0). */
export function caseScore(caseCount: number | null): number {
  const count = caseCount ?? 0;
  const score = Math.min(CASE_SCORE_CAP, count * CASE_SCORE_PER_CASE);
  return count < CASE_MINIMUM ? score - CASE_SHORTFALL_PENALTY : score;
}

/** Lark formula: google_score + case_score. */
export function totalScore(
  googleScore: number | null,
  caseCount: number | null,
): number {
  return (googleScore ?? 0) + caseScore(caseCount);
}

/** Keeps known categories only, de-duplicated, at most three. */
export function normalizeCategories(values: unknown): GoogleReviewCategory[] {
  const list = Array.isArray(values) ? values : [];
  return [...new Set(list.map(String))]
    .filter((c): c is GoogleReviewCategory =>
      (GOOGLE_REVIEW_CATEGORIES as readonly string[]).includes(c),
    )
    .slice(0, MAX_REVIEW_CATEGORIES);
}

/**
 * A reviewer correction replaces the AI classification and its 1/0 category
 * columns, as the n8n feedback step did (src/nodes/feedback.js).
 */
export function classificationFromCorrection(
  categories: GoogleReviewCategory[],
): {
  classification: GoogleReviewCategory[];
  catService: number;
  catAmbiance: number;
  catQualite: number;
  catHygiene: number;
  catSecuriteAlimentaire: number;
  catIndisponible: number;
} {
  const has = (c: GoogleReviewCategory): number =>
    categories.includes(c) ? 1 : 0;
  return {
    classification: categories,
    catService: has('SERVICE'),
    catAmbiance: has('AMBIANCE'),
    catQualite: has('QUALITE'),
    catHygiene: has('HYGIENE'),
    catSecuriteAlimentaire: has('SECURITE_ALIMENTAIRE'),
    catIndisponible: has('INDISPONIBLE'),
  };
}

/** Today's calendar date in Paris, YYYY-MM-DD. */
export function parisToday(now = Date.now()): string {
  return new Date(now).toLocaleDateString('sv-SE', {
    timeZone: 'Europe/Paris',
  });
}

/** YYYY-MM-DD (Paris calendar day) → [start, end) UTC instants for that day range. */
export function parisDayRange(
  from?: string,
  to?: string,
): { gte?: Date; lt?: Date } | undefined {
  if (!from && !to) return undefined;
  const range: { gte?: Date; lt?: Date } = {};
  if (from) range.gte = new Date(parisMidnightIso(from));
  if (to) {
    const next = new Date(`${to}T00:00:00Z`);
    next.setUTCDate(next.getUTCDate() + 1);
    range.lt = new Date(parisMidnightIso(next.toISOString().slice(0, 10)));
  }
  return range;
}

function parisMidnightIso(date: string): string {
  const utc = Date.parse(`${date}T00:00:00Z`);
  const parisWall = Date.parse(
    new Date(utc)
      .toLocaleString('sv-SE', { timeZone: 'Europe/Paris' })
      .replace(' ', 'T') + 'Z',
  );
  return new Date(utc - (parisWall - utc)).toISOString();
}
