"use client";

import type { GoogleMonthlyMetricItem } from "@zhao/types";

import BarList from "../charts/BarList";
import ChartCard from "../charts/ChartCard";
import DivergingBars from "../charts/DivergingBars";
import { useReviews } from "../hooks/ReviewsContext";
import styles from "../reviews.module.css";
import { formatPercent, formatSigned, shortStoreName } from "../utils/format";

type MetricsChartsProps = { items: GoogleMonthlyMetricItem[] };

export default function MetricsCharts({ items }: MetricsChartsProps) {
  const { t } = useReviews();
  const o = t.overview;
  const growth = items
    .filter((item) => item.netGrowth !== null)
    .sort((a, b) => (b.netGrowth ?? 0) - (a.netGrowth ?? 0));
  const rate = items
    .filter((item) => item.growthRate !== null)
    .sort((a, b) => (b.growthRate ?? 0) - (a.growthRate ?? 0));
  const delta = items
    .filter((item) => item.ratingDelta !== null)
    .sort((a, b) => (b.ratingDelta ?? 0) - (a.ratingDelta ?? 0));

  return (
    <div className={styles.chartGrid}>
      <ChartCard index="01" title={o.netGrowth}>
        <BarList
          items={growth.map((item) => ({
            key: item.storeId,
            label: shortStoreName(item.storeName),
            value: item.netGrowth ?? 0,
            display: formatSigned(item.netGrowth),
            color: (item.netGrowth ?? 0) < 0 ? "#c11616" : "#0a0a0a",
          }))}
          label={o.netGrowth}
        />
      </ChartCard>
      <ChartCard index="02" title={o.growthRate}>
        <BarList
          items={rate.map((item) => ({
            key: item.storeId,
            label: shortStoreName(item.storeName),
            value: Math.max(0, (item.growthRate ?? 0) * 100),
            display: formatPercent(item.growthRate, 2),
            color: "#c11616",
          }))}
          label={o.growthRate}
        />
      </ChartCard>
      {delta.some((item) => (item.ratingDelta ?? 0) !== 0) ? (
        <ChartCard index="03" title={o.ratingDelta} wide>
          <DivergingBars
            items={delta.map((item) => ({
              key: item.storeId,
              label: shortStoreName(item.storeName),
              value: item.ratingDelta ?? 0,
              display: formatSigned(item.ratingDelta, 2),
            }))}
            label={o.ratingDelta}
          />
        </ChartCard>
      ) : null}
    </div>
  );
}
