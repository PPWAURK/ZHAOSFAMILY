"use client";

import KpiTile from "../../charts/KpiTile";
import styles from "../../reviews.module.css";
import { useReviews } from "../../hooks/ReviewsContext";
import type { OverviewData } from "../../hooks/useOverviewData";
import { formatNumber, formatPercent, formatSigned } from "../../utils/format";
import { kpiTrends, monthAxis, monthlyKpis, previousMonth } from "../../utils/overview-model";

type Tone = "good" | "bad" | "flat";

function tone(diff: number | null, higherIsBetter: boolean): Tone {
  if (diff === null || Math.abs(diff) < 1e-9) return "flat";
  return diff > 0 === higherIsBetter ? "good" : "bad";
}

function diffOf(now: number | null, before: number | null | undefined): number | null {
  return now === null || before === null || before === undefined ? null : now - before;
}

type OverviewKpisProps = { data: OverviewData; month: string };

export default function OverviewKpis({ data, month }: OverviewKpisProps) {
  const { t } = useReviews();
  const { metrics, scorecards } = data;
  const months = monthAxis(metrics, scorecards);
  const prev = previousMonth(month, months);
  const now = monthlyKpis(month, metrics, scorecards);
  const before = prev ? monthlyKpis(prev, metrics, scorecards) : null;
  const trends = kpiTrends(months, metrics, scorecards, month);

  const totalDiff = diffOf(now.totalReviews, before?.totalReviews);
  const newDiff = diffOf(now.newReviews, before?.newReviews);
  const completionDiff = diffOf(now.completionRate, before?.completionRate);
  const negativeDiff = diffOf(now.negativeRate, before?.negativeRate);
  const ratingDiff = diffOf(now.averageRating, before?.averageRating);
  const v = t.viz;

  return (
    <div className={styles.kpiGrid}>
      <KpiTile
        label={v.kpiTotal}
        value={formatNumber(now.totalReviews)}
        delta={totalDiff === null ? null : formatSigned(totalDiff)}
        deltaTone={tone(totalDiff, true)}
        deltaLabel={v.vsPrev}
        trend={trends.totalReviews}
      />
      <KpiTile
        label={v.kpiNew}
        value={formatNumber(now.newReviews)}
        delta={newDiff === null ? null : formatSigned(newDiff)}
        deltaTone={tone(newDiff, true)}
        deltaLabel={v.vsPrev}
        trend={trends.newReviews}
      />
      <KpiTile
        label={v.kpiCompletion}
        value={formatPercent(now.completionRate)}
        delta={completionDiff === null ? null : `${formatSigned(completionDiff * 100)}pt`}
        deltaTone={tone(completionDiff, true)}
        deltaLabel={v.vsPrev}
        trend={trends.completionRate}
      />
      <KpiTile
        label={v.kpiNegRate}
        value={formatPercent(now.negativeRate, 1)}
        delta={negativeDiff === null ? null : `${formatSigned(negativeDiff * 100, 1)}pt`}
        deltaTone={tone(negativeDiff, false)}
        deltaLabel={v.vsPrev}
        trend={trends.negativeRate}
      />
      <KpiTile
        label={v.kpiRating}
        value={formatNumber(now.averageRating, 2)}
        delta={ratingDiff === null ? null : formatSigned(ratingDiff, 2)}
        deltaTone={tone(ratingDiff, true)}
        deltaLabel={v.vsPrev}
        trend={trends.averageRating}
      />
      <KpiTile
        label={v.kpiOnTarget}
        value={`${now.onTargetStores}/${now.scoredStores}`}
        note={v.storesUnit}
      />
    </div>
  );
}
