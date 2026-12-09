"use client";

import { useMemo } from "react";

import ColumnChart from "../../charts/ColumnChart";
import ChartCard from "../../charts/ChartCard";
import Donut from "../../charts/Donut";
import Legend from "../../charts/Legend";
import { CATEGORY_COLORS } from "../../charts/palette";
import StackedBars from "../../charts/StackedBars";
import { REVIEW_CATEGORIES } from "../../constants/reviews-constants";
import { useReviews } from "../../hooks/ReviewsContext";
import type { OverviewData } from "../../hooks/useOverviewData";
import chartStyles from "../../charts/charts.module.css";
import styles from "../../reviews.module.css";
import { monthTick } from "../../utils/chart-format";
import { formatSigned } from "../../utils/format";
import { previousMonth } from "../../utils/overview-model";

type CategorySectionProps = { data: OverviewData; month: string };

export default function CategorySection({ data, month }: CategorySectionProps) {
  const { t, storeName } = useReviews();
  const v = t.viz;
  const { overview, insights } = data;

  const legendItems = REVIEW_CATEGORIES.map((key) => ({
    key,
    label: t.categories[key],
    color: CATEGORY_COLORS[key],
  }));

  const rows = [...overview.categories]
    .filter((tally) => tally.total > 0)
    .sort((a, b) => b.total - a.total)
    .map((tally) => ({
      key: tally.storeId,
      label: storeName(tally.storeId),
      segments: REVIEW_CATEGORIES.map((key) => ({
        key,
        name: t.categories[key],
        value: tally.byCategory[key] ?? 0,
        color: CATEGORY_COLORS[key],
      })),
    }));

  const shares = REVIEW_CATEGORIES.map((key) => ({
    key,
    name: t.categories[key],
    color: CATEGORY_COLORS[key],
    value: overview.categories.reduce((sum, tally) => sum + (tally.byCategory[key] ?? 0), 0),
  }));
  const negativeTotal = overview.categories.reduce((sum, tally) => sum + tally.total, 0);

  const trend = useMemo(() => {
    const byMonth = new Map<string, Record<string, number>>();
    for (const entry of insights?.categoryByMonth ?? []) {
      const bucket = byMonth.get(entry.month) ?? {};
      for (const key of REVIEW_CATEGORIES)
        bucket[key] = (bucket[key] ?? 0) + (entry.byCategory[key] ?? 0);
      byMonth.set(entry.month, bucket);
    }
    const sorted = [...byMonth.keys()].sort();
    const tagged = (m: string): number =>
      REVIEW_CATEGORIES.reduce((sum, key) => sum + (byMonth.get(m)?.[key] ?? 0), 0);
    const first = sorted.findIndex((m) => tagged(m) > 0);
    const labels = first < 0 ? [] : sorted.slice(first);
    return { labels, byMonth };
  }, [insights]);

  const deltas = useMemo(() => {
    const prev = previousMonth(month, [...trend.byMonth.keys(), month]);
    if (!prev) return null;
    const current = trend.byMonth.get(month) ?? {};
    const before = trend.byMonth.get(prev) ?? {};
    const rowOf = (key: string, name: string, color: string | null) => {
      const now =
        color === null
          ? REVIEW_CATEGORIES.reduce((sum, k) => sum + (current[k] ?? 0), 0)
          : (current[key] ?? 0);
      const was =
        color === null
          ? REVIEW_CATEGORIES.reduce((sum, k) => sum + (before[k] ?? 0), 0)
          : (before[key] ?? 0);
      return { key, name, color, now, was, delta: now - was };
    };
    return {
      prev,
      rows: [
        ...REVIEW_CATEGORIES.map((key) => rowOf(key, t.categories[key], CATEGORY_COLORS[key])),
        rowOf("total", v.deltaTotal, null),
      ],
    };
  }, [trend, month, t, v]);

  return (
    <div className={styles.chartGrid}>
      <ChartCard
        wide
        views={[
          {
            key: "04",
            label: v.tabByStore,
            index: "04",
            title: `${v.categoryStoreTitle} · ${month}`,
            render: () => (
              <>
                <Legend items={legendItems} />
                {rows.length ? (
                  <StackedBars rows={rows} label={v.categoryStoreTitle} />
                ) : (
                  <p className={styles.chartEmpty}>{v.noNegative}</p>
                )}
              </>
            ),
          },
          {
            key: "05",
            label: v.tabShare,
            index: "05",
            title: `${v.categoryShareTitle} · ${month}`,
            render: () => (
              <>
                <div className={chartStyles.donutLayout}>
                  <Donut
                    slices={shares}
                    centerValue={String(negativeTotal)}
                    centerLabel={v.negatives}
                    label={v.categoryShareTitle}
                  />
                  <ul className={chartStyles.donutLegend}>
                    {shares.map((slice) => (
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
            key: "06",
            label: v.tabCategoryTrend,
            index: "06",
            title: v.categoryTrendTitle,
            render: () => (
              <>
                <Legend items={legendItems} />
                {trend.labels.length > 0 ? (
                  <ColumnChart
                    labels={trend.labels.map((m, i) => monthTick(m, trend.labels[i - 1]))}
                    series={REVIEW_CATEGORIES.map((key) => ({
                      key,
                      name: t.categories[key],
                      color: CATEGORY_COLORS[key],
                      values: trend.labels.map((m) => trend.byMonth.get(m)?.[key] ?? 0),
                    }))}
                    height={240}
                    label={v.categoryTrendTitle}
                  />
                ) : (
                  <p className={styles.chartEmpty}>{v.noData}</p>
                )}
                <h3 className={styles.deltaTitle}>
                  {v.categoryDeltaTitle} · {month}
                  {deltas ? ` ${v.vsPrevious} ${deltas.prev}` : ""}
                </h3>
                {deltas ? (
                  <ul className={styles.deltaGrid}>
                    {deltas.rows.map((row) => (
                      <li key={row.key} className={styles.deltaItem}>
                        <span className={styles.deltaName}>
                          {row.color ? <i style={{ background: row.color }} /> : null}
                          {row.name}
                        </span>
                        <b>{row.now}</b>
                        {/* More negatives is bad: an increase is red, a decrease is green. */}
                        <span
                          className={`${styles.deltaValue} ${
                            row.delta > 0 ? styles.down : row.delta < 0 ? styles.up : ""
                          }`}
                        >
                          {row.delta > 0 ? "▲" : row.delta < 0 ? "▼" : "–"}{" "}
                          {formatSigned(row.delta)}
                        </span>
                        <small>
                          {v.vsPrevious} {row.was}
                        </small>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className={styles.chartEmpty}>{v.noPreviousMonth}</p>
                )}
              </>
            ),
          },
        ]}
        title={v.categoryStoreTitle}
      />
    </div>
  );
}
