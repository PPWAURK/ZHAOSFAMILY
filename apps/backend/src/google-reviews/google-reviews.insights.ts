// Pure aggregation behind GET /google-reviews/insights (rating spread, categories, timing).
import {
  GOOGLE_REVIEW_CATEGORIES,
  type GoogleCategoryMonth,
  type GoogleRatingDistribution,
  type GoogleRatingMonth,
  type GoogleReviewCategory,
  type GoogleStoreHandling,
} from './google-reviews.types';
import { NEGATIVE_RATING_MAX } from './google-reviews.rules';

export type InsightRow = {
  storeId: string;
  rating: number | null;
  reviewCreatedAt: Date | null;
  hasReply: boolean;
  status: string | null;
  catService: number | null;
  catAmbiance: number | null;
  catQualite: number | null;
  catHygiene: number | null;
  catSecuriteAlimentaire: number | null;
  catIndisponible: number | null;
};

export type Insights = {
  ratingDistribution: GoogleRatingDistribution[];
  ratingByMonth: GoogleRatingMonth[];
  handling: GoogleStoreHandling[];
  categoryByMonth: GoogleCategoryMonth[];
  weekdayHour: number[][];
};

const HANDLED_STATUS = 'Traité';
// Same cycle as the n8n scorecard: the 25th 00:00 (Paris) up to, not including,
// the next 25th. A cycle is named after the month it starts in.
const CYCLE_CUTOFF_DAY = 25;
const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

const parisParts = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Europe/Paris',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  weekday: 'short',
  hour: '2-digit',
  hourCycle: 'h23',
});

function cycleMonth(year: number, month: number, day: number): string {
  // Date.UTC rolls month 0 back to December of the previous year.
  const offset = day < CYCLE_CUTOFF_DAY ? 2 : 1;
  return new Date(Date.UTC(year, month - offset, 1)).toISOString().slice(0, 7);
}

function partsOf(date: Date): { cycle: string; weekday: number; hour: number } {
  const values: Record<string, string> = {};
  for (const part of parisParts.formatToParts(date)) {
    values[part.type] = part.value;
  }
  return {
    cycle: cycleMonth(
      Number(values.year),
      Number(values.month),
      Number(values.day),
    ),
    weekday: Math.max(0, WEEKDAYS.indexOf(values.weekday)),
    hour: Number(values.hour) % 24,
  };
}

function categoriesOf(row: InsightRow): GoogleReviewCategory[] {
  const flags: Record<GoogleReviewCategory, number | null> = {
    SERVICE: row.catService,
    AMBIANCE: row.catAmbiance,
    QUALITE: row.catQualite,
    HYGIENE: row.catHygiene,
    SECURITE_ALIMENTAIRE: row.catSecuriteAlimentaire,
    INDISPONIBLE: row.catIndisponible,
  };
  return GOOGLE_REVIEW_CATEGORIES.filter((key) => (flags[key] ?? 0) > 0);
}

function emptyCategories(): Record<GoogleReviewCategory, number> {
  return Object.fromEntries(
    GOOGLE_REVIEW_CATEGORIES.map((key) => [key, 0]),
  ) as Record<GoogleReviewCategory, number>;
}

export function buildInsights(rows: InsightRow[]): Insights {
  const ratings = new Map<string, number[]>();
  const ratingMonths = new Map<string, GoogleRatingMonth>();
  const handling = new Map<string, GoogleStoreHandling>();
  const categories = new Map<string, GoogleCategoryMonth>();
  const weekdayHour = WEEKDAYS.map(() => new Array<number>(24).fill(0));

  for (const row of rows) {
    if (row.rating !== null && row.rating >= 1 && row.rating <= 5) {
      const counts = ratings.get(row.storeId) ?? new Array<number>(5).fill(0);
      counts[row.rating - 1] += 1;
      ratings.set(row.storeId, counts);
    }

    const parts = row.reviewCreatedAt ? partsOf(row.reviewCreatedAt) : null;
    if (parts) weekdayHour[parts.weekday][parts.hour] += 1;

    if (parts && row.rating !== null && row.rating >= 1 && row.rating <= 5) {
      const key = `${row.storeId}|${parts.cycle}`;
      const entry = ratingMonths.get(key) ?? {
        month: parts.cycle,
        storeId: row.storeId,
        counts: new Array<number>(5).fill(0),
      };
      entry.counts[row.rating - 1] += 1;
      ratingMonths.set(key, entry);
    }

    const isNegative = row.rating !== null && row.rating <= NEGATIVE_RATING_MAX;
    if (!isNegative) continue;

    const stats = handling.get(row.storeId) ?? {
      storeId: row.storeId,
      negatives: 0,
      handled: 0,
      replied: 0,
    };
    stats.negatives += 1;
    if (row.status === HANDLED_STATUS) stats.handled += 1;
    if (row.hasReply) stats.replied += 1;
    handling.set(row.storeId, stats);

    if (!parts) continue;
    const key = `${row.storeId}|${parts.cycle}`;
    const entry = categories.get(key) ?? {
      month: parts.cycle,
      storeId: row.storeId,
      byCategory: emptyCategories(),
    };
    for (const category of categoriesOf(row)) entry.byCategory[category] += 1;
    categories.set(key, entry);
  }

  return {
    ratingDistribution: [...ratings.entries()]
      .map(([storeId, counts]) => ({ storeId, counts }))
      .sort((a, b) => a.storeId.localeCompare(b.storeId)),
    ratingByMonth: [...ratingMonths.values()].sort(
      (a, b) =>
        a.month.localeCompare(b.month) || a.storeId.localeCompare(b.storeId),
    ),
    handling: [...handling.values()].sort((a, b) =>
      a.storeId.localeCompare(b.storeId),
    ),
    categoryByMonth: [...categories.values()].sort(
      (a, b) =>
        a.month.localeCompare(b.month) || a.storeId.localeCompare(b.storeId),
    ),
    weekdayHour,
  };
}
