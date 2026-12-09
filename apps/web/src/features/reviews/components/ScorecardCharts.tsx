"use client";

import type { GoogleScorecardItem } from "@zhao/types";

import BarList from "../charts/BarList";
import ChartCard from "../charts/ChartCard";
import DivergingBars from "../charts/DivergingBars";
import { TONE_COLORS } from "../charts/palette";
import { useReviews } from "../hooks/ReviewsContext";
import styles from "../reviews.module.css";
import {
  formatNumber,
  formatPercent,
  resolveCompletionTone,
  shortStoreName,
} from "../utils/format";

const COMPLETION_BAR_MAX_PERCENT = 200;

type ScorecardChartsProps = { items: GoogleScorecardItem[] };

export default function ScorecardCharts({ items }: ScorecardChartsProps) {
  const { t } = useReviews();
  const v = t.viz;
  const byScore = [...items].sort((a, b) => b.totalScore - a.totalScore);
  const byCompletion = items
    .filter((item) => item.completionRate !== null)
    .sort((a, b) => (b.completionRate ?? 0) - (a.completionRate ?? 0));

  return (
    <div className={styles.chartGrid}>
      <ChartCard index="01" title={v.scoreTitle} hint={v.scoreHint}>
        <DivergingBars
          items={byScore.map((item) => ({
            key: item.storeId,
            label: shortStoreName(item.storeName),
            value: item.totalScore,
            display: formatNumber(item.totalScore, 1),
          }))}
          label={v.scoreTitle}
        />
      </ChartCard>
      <ChartCard index="02" title={v.completionTitle} hint={v.completionHint}>
        <BarList
          items={byCompletion.map((item) => ({
            key: item.storeId,
            label: shortStoreName(item.storeName),
            sub: `${formatNumber(item.newReviews)} / ${formatNumber(item.reviewTarget)}`,
            value: (item.completionRate ?? 0) * 100,
            display: formatPercent(item.completionRate),
            color: TONE_COLORS[resolveCompletionTone(item.completionRate)],
          }))}
          max={COMPLETION_BAR_MAX_PERCENT}
          marker={{ value: 100, label: "100%" }}
          label={v.completionTitle}
        />
      </ChartCard>
    </div>
  );
}
