import type {
  GoogleMonthlyMetricItem,
  GoogleReviewSnapshotItem,
  GoogleScorecardItem,
} from "@zhao/types";

export type MonthlyKpis = {
  totalReviews: number | null;
  newReviews: number | null;
  completionRate: number | null;
  negativeRate: number | null;
  averageRating: number | null;
  onTargetStores: number;
  scoredStores: number;
};

export type KpiTrends = {
  totalReviews: (number | null)[];
  newReviews: (number | null)[];
  completionRate: (number | null)[];
  negativeRate: (number | null)[];
  averageRating: (number | null)[];
};

const TREND_MONTHS = 12;

export function previousMonth(month: string, months: string[]): string | undefined {
  const sorted = [...months].sort();
  const index = sorted.indexOf(month);
  return index > 0 ? sorted[index - 1] : undefined;
}

/** Union of every month seen in metrics or scorecards, oldest first, capped to the last 12. */
export function monthAxis(
  metrics: GoogleMonthlyMetricItem[],
  scorecards: GoogleScorecardItem[],
): string[] {
  const active = new Set<string>();
  metrics.forEach((item) => {
    if ((item.newReviewsByDate ?? 0) > 0 || (item.endTotal ?? 0) > 0) active.add(item.month);
  });
  scorecards.forEach((item) => active.add(item.month));
  return [...active].sort().slice(-TREND_MONTHS);
}

function sum(values: (number | null)[]): number | null {
  const present = values.filter((value): value is number => value !== null);
  return present.length ? present.reduce((total, value) => total + value, 0) : null;
}

function ratio(numerator: number | null, denominator: number | null): number | null {
  if (numerator === null || denominator === null || denominator <= 0) return null;
  return numerator / denominator;
}

/** New reviews for a store-month: the scorecard figure, else the metric's by-date count. */
export function newReviewsOf(
  storeId: string,
  month: string,
  metrics: GoogleMonthlyMetricItem[],
  scorecards: GoogleScorecardItem[],
): number | null {
  const card = scorecards.find((item) => item.storeId === storeId && item.month === month);
  if (card?.newReviews !== null && card?.newReviews !== undefined) return card.newReviews;
  const metric = metrics.find((item) => item.storeId === storeId && item.month === month);
  return metric?.newReviewsByDate ?? null;
}

export function monthlyKpis(
  month: string,
  metrics: GoogleMonthlyMetricItem[],
  scorecards: GoogleScorecardItem[],
): MonthlyKpis {
  const cards = scorecards.filter((item) => item.month === month);
  const stats = metrics.filter((item) => item.month === month);

  const newReviews =
    sum(cards.map((card) => card.newReviews)) ??
    sum(stats.map((metric) => metric.newReviewsByDate));
  const targets = sum(cards.map((card) => (card.newReviews === null ? null : card.reviewTarget)));
  const negatives = sum(cards.map((card) => card.negativeCount));

  const ratedStats = stats.filter((metric) => metric.avgRatingEnd !== null);
  const weight = sum(ratedStats.map((metric) => metric.endTotal ?? 1)) ?? 0;
  const weighted = ratedStats.reduce(
    (total, metric) => total + (metric.avgRatingEnd ?? 0) * (metric.endTotal ?? 1),
    0,
  );

  return {
    totalReviews: sum(stats.map((metric) => metric.endTotal)),
    newReviews,
    completionRate: ratio(newReviews, targets),
    negativeRate: ratio(negatives, newReviews),
    averageRating: weight > 0 ? weighted / weight : null,
    onTargetStores: cards.filter((card) => (card.completionRate ?? 0) >= 1).length,
    scoredStores: cards.filter((card) => card.completionRate !== null).length,
  };
}

export function kpiTrends(
  months: string[],
  metrics: GoogleMonthlyMetricItem[],
  scorecards: GoogleScorecardItem[],
  upTo: string,
): KpiTrends {
  const axis = months.filter((month) => month <= upTo);
  const rows = axis.map((month) => monthlyKpis(month, metrics, scorecards));
  return {
    totalReviews: rows.map((row) => row.totalReviews),
    newReviews: rows.map((row) => row.newReviews),
    completionRate: rows.map((row) => row.completionRate),
    negativeRate: rows.map((row) => row.negativeRate),
    averageRating: rows.map((row) => row.averageRating),
  };
}

/** Snapshots per store, oldest first, one rating per observed day. */
export function ratingSeries(
  snapshots: GoogleReviewSnapshotItem[],
): Map<string, { date: string; rating: number; total: number | null }[]> {
  const byStore = new Map<string, { date: string; rating: number; total: number | null }[]>();
  const ordered = [...snapshots].sort((a, b) => a.observedDate.localeCompare(b.observedDate));
  for (const snap of ordered) {
    if (snap.averageRating === null) continue;
    const list = byStore.get(snap.storeId) ?? [];
    list.push({ date: snap.observedDate, rating: snap.averageRating, total: snap.reviewTotal });
    byStore.set(snap.storeId, list);
  }
  return byStore;
}

/** Share of a value within its total, 0 when the total is empty. */
export function shareOf(value: number, total: number): number {
  return total > 0 ? value / total : 0;
}

/** Last N entries whose value is present. */
export function lastValues<T>(items: T[], count: number): T[] {
  return items.slice(-count);
}
