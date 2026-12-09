"use client";

import ChartCard from "../../charts/ChartCard";
import Heatmap from "../../charts/Heatmap";
import Legend from "../../charts/Legend";
import { STAR_COLORS } from "../../charts/palette";
import StackedBars from "../../charts/StackedBars";
import { useReviews } from "../../hooks/ReviewsContext";
import type { OverviewData } from "../../hooks/useOverviewData";
import styles from "../../reviews.module.css";
import { redRamp, weekdayLabels } from "../../utils/chart-format";
import { formatPercent } from "../../utils/format";

const STARS = [1, 2, 3, 4, 5];
const HOUR_LABEL_STEP = 3;

type BehaviourSectionProps = { data: OverviewData };

export default function BehaviourSection({ data }: BehaviourSectionProps) {
  const { t, lang, storeName } = useReviews();
  const v = t.viz;
  const { insights } = data;

  if (!insights) {
    return (
      <div className={styles.chartGrid}>
        <ChartCard index="10" title={v.weekdayTitle} wide>
          <p className={styles.chartEmpty}>{t.common.loading}</p>
        </ChartCard>
      </div>
    );
  }

  const days = weekdayLabels(lang);
  const peak = Math.max(1, ...insights.weekdayHour.flat());
  const hourCols = Array.from({ length: 24 }, (_, hour) => ({
    key: String(hour),
    label: hour % HOUR_LABEL_STEP === 0 ? String(hour) : "",
  }));

  const starTotals = STARS.map((_, index) =>
    insights.ratingDistribution.reduce((sum, row) => sum + (row.counts[index] ?? 0), 0),
  );
  // Only stars that actually occur: the store currently syncs negative reviews (1–3★) only.
  const shownStars = STARS.filter((_, index) => (starTotals[index] ?? 0) > 0);
  const starRow = (key: string, label: string, counts: number[]) => ({
    key,
    label,
    segments: shownStars.map((star) => ({
      key: String(star),
      name: `${star}★`,
      value: counts[star - 1] ?? 0,
      color: STAR_COLORS[star - 1] ?? "#999",
    })),
  });
  const starRows = [
    starRow("all", v.total, starTotals),
    ...insights.ratingDistribution.map((row) =>
      starRow(row.storeId, storeName(row.storeId), row.counts),
    ),
  ];

  const handlingRows = [...insights.handling]
    .sort((a, b) => b.negatives - a.negatives)
    .map((row) => ({
      key: row.storeId,
      label: `${storeName(row.storeId)} · ${v.replyRate} ${formatPercent(row.negatives ? row.replied / row.negatives : null)}`,
      segments: [
        { key: "handled", name: v.handledLabel, value: row.handled, color: "#2f8a4e" },
        {
          key: "pending",
          name: v.pendingLabel,
          value: row.negatives - row.handled,
          color: "#c11616",
        },
      ],
    }));

  return (
    <div className={styles.chartGrid}>
      <ChartCard
        wide
        views={[
          {
            key: "10",
            label: v.tabWeekday,
            index: "10",
            title: v.weekdayTitle,
            hint: v.weekdayHint,
            render: () => (
              <>
                <Heatmap
                  rows={days.map((day) => ({ key: day, label: day }))}
                  cols={hourCols}
                  cells={insights.weekdayHour.map((row, dayIndex) =>
                    row.map((count, hour) => ({
                      value: count,
                      text: String(count),
                      tooltip: `${days[dayIndex]} ${hour}:00 — ${count} ${v.reviewsUnit}`,
                    })),
                  )}
                  colorFor={(value) => redRamp(value / peak)}
                  compact
                  label={v.weekdayTitle}
                />
              </>
            ),
          },
          {
            key: "11",
            label: v.tabStars,
            index: "11",
            title: v.starsTitle,
            hint: v.starsHint,
            render: () => (
              <>
                <Legend
                  items={shownStars.map((star) => ({
                    key: String(star),
                    label: `${star}★`,
                    color: STAR_COLORS[star - 1] ?? "#999",
                  }))}
                />
                <StackedBars rows={starRows} normalize label={v.starsTitle} />
              </>
            ),
          },
          {
            key: "12",
            label: v.tabHandling,
            index: "12",
            title: v.handlingTitle,
            hint: v.handlingHint,
            render: () => (
              <>
                <Legend
                  items={[
                    { key: "handled", label: v.handledLabel, color: "var(--good)" },
                    { key: "pending", label: v.pendingLabel, color: "var(--red)" },
                  ]}
                />
                {handlingRows.length ? (
                  <StackedBars rows={handlingRows} label={v.handlingTitle} />
                ) : (
                  <p className={styles.chartEmpty}>{v.noNegative}</p>
                )}
              </>
            ),
          },
        ]}
        title={v.weekdayTitle}
      />
    </div>
  );
}
