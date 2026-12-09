"use client";

import { useQuery } from "@tanstack/react-query";
import { googleReviewsQueryKeys } from "@zhao/api";
import type { GoogleInsightsQuery } from "@zhao/types";

import BarList from "../charts/BarList";
import ChartCard from "../charts/ChartCard";
import chartStyles from "../charts/charts.module.css";
import ColumnChart from "../charts/ColumnChart";
import Donut from "../charts/Donut";
import KpiTile from "../charts/KpiTile";
import { CATEGORY_COLORS, STAR_COLORS } from "../charts/palette";
import { REVIEW_CATEGORIES } from "../constants/reviews-constants";
import { useReviews } from "../hooks/ReviewsContext";
import { googleReviewsApi } from "../services/reviewsApi";
import styles from "../reviews.module.css";
import { monthTick } from "../utils/chart-format";
import { formatPercent } from "../utils/format";
import type { ReviewFilterValues } from "./ReviewFilters";

const STARS = [1, 2, 3, 4, 5];

/** The same filters the list below uses, so the charts describe exactly those reviews. */
function toInsightsQuery(filters: ReviewFilterValues): GoogleInsightsQuery {
  return {
    storeId: filters.storeId || undefined,
    from: filters.from || undefined,
    to: filters.to || undefined,
    maxRating: filters.maxRating,
    status: filters.status || undefined,
    category: filters.category || undefined,
    search: filters.search.trim() || undefined,
  };
}

type NegativeSummaryProps = { filters: ReviewFilterValues };

export default function NegativeSummary({ filters }: NegativeSummaryProps) {
  const { t, storeName } = useReviews();
  const v = t.viz;
  const params = toInsightsQuery(filters);
  const query = useQuery({
    queryKey: googleReviewsQueryKeys.insights(params),
    queryFn: () => googleReviewsApi.getInsights(params),
    placeholderData: (previous) => previous,
  });
  const insights = query.data;
  if (!insights) return null;

  const negatives = insights.handling.reduce((sum, row) => sum + row.negatives, 0);
  const handled = insights.handling.reduce((sum, row) => sum + row.handled, 0);
  const replied = insights.handling.reduce((sum, row) => sum + row.replied, 0);

  const months = [...new Set(insights.categoryByMonth.map((entry) => entry.month))].sort();
  const monthValues = (key: (typeof REVIEW_CATEGORIES)[number]): number[] =>
    months.map((m) =>
      insights.categoryByMonth
        .filter((entry) => entry.month === m)
        .reduce((sum, entry) => sum + (entry.byCategory[key] ?? 0), 0),
    );
  const categoryTotals = REVIEW_CATEGORIES.map((key) => ({
    key,
    name: t.categories[key],
    color: CATEGORY_COLORS[key],
    value: monthValues(key).reduce((sum, count) => sum + count, 0),
  })).filter((slice) => slice.value > 0);

  const storeItems = [...insights.handling]
    .filter((row) => row.negatives > 0)
    .sort((a, b) => b.negatives - a.negatives)
    .map((row) => ({
      key: row.storeId,
      label: storeName(row.storeId),
      value: row.negatives,
      display: String(row.negatives),
    }));

  const starTotals = STARS.map((star) =>
    insights.ratingDistribution.reduce((sum, row) => sum + (row.counts[star - 1] ?? 0), 0),
  );
  const starItems = STARS.flatMap((star, index) =>
    (starTotals[index] ?? 0) > 0
      ? [
          {
            key: String(star),
            label: `${star}★`,
            value: starTotals[index] ?? 0,
            display: String(starTotals[index]),
            color: STAR_COLORS[index],
          },
        ]
      : [],
  );

  const empty = <p className={styles.chartEmpty}>{v.noData}</p>;

  return (
    <>
      <div className={styles.kpiGrid}>
        <KpiTile label={v.negatives} value={String(negatives)} note={v.reviewsUnit} />
        <KpiTile label={v.pendingCount} value={String(negatives - handled)} deltaTone="bad" />
        <KpiTile
          label={v.handledCount}
          value={String(handled)}
          note={formatPercent(negatives ? handled / negatives : null)}
        />
        <KpiTile
          label={v.replyRate}
          value={formatPercent(negatives ? replied / negatives : null)}
        />
      </div>
      <div className={styles.chartGrid}>
        <ChartCard
          wide
          title={v.byCategory}
          views={[
            {
              key: "share",
              label: v.tabShare,
              title: v.byCategory,
              render: () =>
                categoryTotals.length ? (
                  <div className={chartStyles.donutLayout}>
                    <Donut
                      slices={categoryTotals}
                      centerValue={String(negatives)}
                      centerLabel={v.negatives}
                      label={v.byCategory}
                    />
                    <ul className={chartStyles.donutLegend}>
                      {categoryTotals.map((slice) => (
                        <li key={slice.key}>
                          <i style={{ background: slice.color }} />
                          {slice.name}
                          <b>{slice.value}</b>
                        </li>
                      ))}
                    </ul>
                  </div>
                ) : (
                  empty
                ),
            },
            {
              key: "month",
              label: v.tabCategoryTrend,
              title: v.byMonth,
              render: () =>
                months.length ? (
                  <ColumnChart
                    labels={months.map((m, i) => monthTick(m, months[i - 1]))}
                    series={REVIEW_CATEGORIES.map((key) => ({
                      key,
                      name: t.categories[key],
                      color: CATEGORY_COLORS[key],
                      values: monthValues(key),
                    }))}
                    height={220}
                    label={v.byMonth}
                  />
                ) : (
                  empty
                ),
            },
            {
              key: "store",
              label: v.tabByStore,
              title: v.byStore,
              render: () =>
                storeItems.length ? <BarList items={storeItems} label={v.byStore} /> : empty,
            },
            {
              key: "stars",
              label: v.tabStars,
              title: v.byStars,
              render: () =>
                starItems.length ? <BarList items={starItems} label={v.byStars} /> : empty,
            },
          ]}
        />
      </div>
    </>
  );
}
