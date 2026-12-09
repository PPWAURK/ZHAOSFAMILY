"use client";

import Link from "next/link";
import { useMemo } from "react";

import { useQuery } from "@tanstack/react-query";
import { googleReviewsQueryKeys } from "@zhao/api";

import ChartCard from "../charts/ChartCard";
import ColumnChart from "../charts/ColumnChart";
import Donut from "../charts/Donut";
import KpiTile from "../charts/KpiTile";
import Legend from "../charts/Legend";
import LineChart from "../charts/LineChart";
import { CATEGORY_COLORS, STAR_COLORS } from "../charts/palette";
import StackedBars from "../charts/StackedBars";
import chartStyles from "../charts/charts.module.css";
import { DAILY_TREND_DAYS, REVIEW_CATEGORIES } from "../constants/reviews-constants";
import { useReviews } from "../hooks/ReviewsContext";
import { googleReviewsApi } from "../services/reviewsApi";
import styles from "../reviews.module.css";
import { monthTick } from "../utils/chart-format";
import { daysAgoIso, formatNumber, formatPercent, formatSigned } from "../utils/format";
import { monthAxis, newReviewsOf } from "../utils/overview-model";

const STARS = [1, 2, 3, 4, 5];

type StoreDashboardProps = { storeId: string };

export default function StoreDashboard({ storeId }: StoreDashboardProps) {
  const { t, stores, storeName } = useReviews();
  const v = t.viz;
  const store = stores.find((item) => item.storeId === storeId);
  const from = daysAgoIso(DAILY_TREND_DAYS);

  const daily = useQuery({
    queryKey: googleReviewsQueryKeys.daily({ storeId, from }),
    queryFn: () => googleReviewsApi.listDaily({ storeId, from }),
  });
  const snapshots = useQuery({
    queryKey: googleReviewsQueryKeys.snapshots(storeId),
    queryFn: () => googleReviewsApi.listSnapshots(storeId),
  });
  const metrics = useQuery({
    queryKey: googleReviewsQueryKeys.metrics(),
    queryFn: () => googleReviewsApi.listMetrics(),
  });
  const scorecards = useQuery({
    queryKey: googleReviewsQueryKeys.scorecards(),
    queryFn: () => googleReviewsApi.listScorecards(),
  });
  const insights = useQuery({
    queryKey: googleReviewsQueryKeys.insights({ storeId }),
    queryFn: () => googleReviewsApi.getInsights({ storeId }),
  });

  const model = useMemo(() => {
    const allMetrics = metrics.data ?? [];
    const allCards = scorecards.data ?? [];
    const months = monthAxis(
      allMetrics.filter((item) => item.storeId === storeId),
      allCards.filter((item) => item.storeId === storeId),
    );
    const latestMonth = months[months.length - 1];
    const card = allCards.find((item) => item.storeId === storeId && item.month === latestMonth);
    const metric = allMetrics.find(
      (item) => item.storeId === storeId && item.month === latestMonth,
    );
    const ordered = [...(snapshots.data ?? [])].sort((a, b) =>
      a.observedDate.localeCompare(b.observedDate),
    );
    const latestSnap = ordered[ordered.length - 1];
    const monthAgo = ordered[Math.max(0, ordered.length - 31)];
    const days = [...(daily.data ?? [])].sort((a, b) => a.date.localeCompare(b.date));
    return {
      months,
      latestMonth,
      card,
      metric,
      ordered,
      latestSnap,
      monthAgo,
      days,
      allMetrics,
      allCards,
    };
  }, [metrics.data, scorecards.data, snapshots.data, daily.data, storeId]);

  const { months, card, ordered, latestSnap, monthAgo, days, allMetrics, allCards, latestMonth } =
    model;

  const growth =
    typeof latestSnap?.reviewTotal === "number" && typeof monthAgo?.reviewTotal === "number"
      ? latestSnap.reviewTotal - monthAgo.reviewTotal
      : null;

  const categoryTotals = REVIEW_CATEGORIES.map((key) => ({
    key,
    name: t.categories[key],
    color: CATEGORY_COLORS[key],
    value: (insights.data?.categoryByMonth ?? []).reduce(
      (sum, entry) => sum + (entry.byCategory[key] ?? 0),
      0,
    ),
  }));
  const categoryTotal = categoryTotals.reduce((sum, slice) => sum + slice.value, 0);
  const stars =
    insights.data?.ratingDistribution.find((row) => row.storeId === storeId)?.counts ?? [];
  const shownStars = STARS.filter((star) => (stars[star - 1] ?? 0) > 0);
  const handling = insights.data?.handling.find((row) => row.storeId === storeId);

  const monthlyValues = months.map((m) => newReviewsOf(storeId, m, allMetrics, allCards) ?? 0);

  return (
    <>
      <div className={styles.kpiGrid}>
        <KpiTile
          label={v.kpiTotal}
          value={formatNumber(latestSnap?.reviewTotal)}
          delta={growth === null ? null : formatSigned(growth)}
          deltaTone={growth && growth > 0 ? "good" : "flat"}
          deltaLabel="30d"
          trend={ordered.slice(-60).map((snap) => snap.reviewTotal)}
        />
        <KpiTile
          label={v.kpiRating}
          value={
            typeof latestSnap?.averageRating === "number"
              ? latestSnap.averageRating.toFixed(1)
              : "—"
          }
          note="★"
        />
        <KpiTile
          label={`${v.kpiNew} · ${latestMonth ?? ""}`}
          value={formatNumber(card?.newReviews ?? model.metric?.newReviewsByDate)}
          note={store?.monthlyReviewTarget ? `${v.target} ${store.monthlyReviewTarget}` : undefined}
        />
        <KpiTile label={v.kpiCompletion} value={formatPercent(card?.completionRate)} />
        <KpiTile
          label={v.kpiNegRate}
          value={formatPercent(card?.negativeRate, 1)}
          note={
            typeof card?.negativeCount === "number"
              ? `${card.negativeCount} ${v.negatives}`
              : undefined
          }
        />
        <KpiTile
          label={t.scorecard.totalScore ?? "Score"}
          value={formatNumber(card?.totalScore, 1)}
        />
      </div>

      <div className={styles.chartGrid}>
        <ChartCard index="01" title={v.dailyTitle} hint={v.dailyHint} wide>
          <Legend
            items={[
              { key: "other", label: v.positives, color: "var(--ink-20)" },
              { key: "neg", label: v.negatives, color: "var(--red)" },
            ]}
          />
          {days.length ? (
            <ColumnChart
              labels={days.map((day) => day.date.slice(5))}
              series={[
                {
                  key: "other",
                  name: v.positives,
                  color: "#c9c4b8",
                  values: days.map((day) => Math.max(0, day.totalCount - day.negativeCount)),
                },
                {
                  key: "neg",
                  name: v.negatives,
                  color: "#c11616",
                  values: days.map((day) => day.negativeCount),
                },
              ]}
              height={240}
              label={v.dailyTitle}
            />
          ) : (
            <p className={styles.chartEmpty}>{v.noData}</p>
          )}
        </ChartCard>
        <ChartCard
          wide
          views={[
            {
              key: "02",
              label: v.tabCumulative,
              index: "02",
              title: v.totalLineTitle,
              render: () => (
                <>
                  {ordered.length > 1 ? (
                    <LineChart
                      labels={ordered.map((snap) =>
                        snap.observedDate.slice(2, 7).replace("-", "/"),
                      )}
                      series={[
                        {
                          key: "total",
                          name: v.kpiTotal,
                          color: "#c11616",
                          values: ordered.map((snap) => snap.reviewTotal),
                          width: 2.2,
                        },
                      ]}
                      height={240}
                      label={v.totalLineTitle}
                    />
                  ) : (
                    <p className={styles.chartEmpty}>{v.noData}</p>
                  )}
                </>
              ),
            },
            {
              key: "03",
              label: v.tabMonthly,
              index: "03",
              title: v.monthlyTitle,
              hint: v.monthlyHint,
              render: () => (
                <>
                  {months.length ? (
                    <ColumnChart
                      labels={months.map((m, i) => monthTick(m, months[i - 1]))}
                      series={[
                        { key: "new", name: v.kpiNew, color: "#0a0a0a", values: monthlyValues },
                      ]}
                      refLine={
                        store?.monthlyReviewTarget
                          ? {
                              value: store.monthlyReviewTarget,
                              label: `${v.target} ${store.monthlyReviewTarget}`,
                            }
                          : undefined
                      }
                      height={240}
                      label={v.monthlyTitle}
                    />
                  ) : (
                    <p className={styles.chartEmpty}>{v.noData}</p>
                  )}
                </>
              ),
            },
            {
              key: "04",
              label: v.tabShare,
              index: "04",
              title: v.categoryShareTitle,
              render: () => (
                <>
                  <div className={chartStyles.donutLayout}>
                    <Donut
                      slices={categoryTotals}
                      centerValue={String(categoryTotal)}
                      centerLabel={v.negatives}
                      label={v.categoryShareTitle}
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
                </>
              ),
            },
            {
              key: "05",
              label: v.tabStars,
              index: "05",
              title: v.starsTitle,
              render: () => (
                <>
                  {shownStars.length ? (
                    <>
                      <Legend
                        items={shownStars.map((star) => ({
                          key: String(star),
                          label: `${star}★`,
                          color: STAR_COLORS[star - 1] ?? "#999",
                        }))}
                      />
                      <StackedBars
                        rows={[
                          {
                            key: storeId,
                            label: storeName(storeId),
                            segments: shownStars.map((star) => ({
                              key: String(star),
                              name: `${star}★`,
                              value: stars[star - 1] ?? 0,
                              color: STAR_COLORS[star - 1] ?? "#999",
                            })),
                          },
                        ]}
                        normalize
                        label={v.starsTitle}
                      />
                    </>
                  ) : (
                    <p className={styles.chartEmpty}>{v.noData}</p>
                  )}
                  {handling ? (
                    <p className={styles.chartCaption}>
                      {v.handlingTitle}: {handling.handled}/{handling.negatives} · {v.replyRate}{" "}
                      {formatPercent(
                        handling.negatives ? handling.replied / handling.negatives : null,
                      )}{" "}
                      ·{" "}
                      <Link
                        href={`/dashboard/reviews/negative/?store=${encodeURIComponent(storeId)}`}
                        className={styles.inlineLink}
                      >
                        {t.tabs.negative} →
                      </Link>
                    </p>
                  ) : null}
                </>
              ),
            },
          ]}
          title={v.totalLineTitle}
        />
      </div>
    </>
  );
}
