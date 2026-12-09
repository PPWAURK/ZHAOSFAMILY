"use client";

import { useMemo, useState } from "react";

import BarList from "../../charts/BarList";
import Bubble, { type BubblePoint } from "../../charts/Bubble";
import ChartCard from "../../charts/ChartCard";
import Heatmap, { type HeatmapCell } from "../../charts/Heatmap";
import Sparkline from "../../charts/Sparkline";
import { TONE_COLORS } from "../../charts/palette";
import { useReviews } from "../../hooks/ReviewsContext";
import type { OverviewData } from "../../hooks/useOverviewData";
import styles from "../../reviews.module.css";
import { inkRamp, redRamp, storeNumber, toneTint } from "../../utils/chart-format";
import {
  formatNumber,
  formatPercent,
  formatSigned,
  resolveCompletionTone,
} from "../../utils/format";
import { newReviewsOf, previousMonth, ratingSeries } from "../../utils/overview-model";

type HeatMetric = "completion" | "negative" | "new";
type HeatView = "months" | "month";
const HEAT_MONTHS = 8;
const SPARK_POINTS = 45;
const DELTA_WINDOW = SPARK_POINTS - 1;
const NEGATIVE_RATE_FULL_SCALE = 0.3;
const COMPLETION_BAR_MAX_PERCENT = 200;

type CompareSectionProps = { data: OverviewData; month: string };

export default function CompareSection({ data, month }: CompareSectionProps) {
  const { t, stores, storeName } = useReviews();
  const v = t.viz;
  const { metrics, scorecards, snapshots, overview } = data;
  const [metric, setMetric] = useState<HeatMetric>("completion");
  const [view, setView] = useState<HeatView>("months");

  const storeIds = useMemo(() => stores.filter((s) => s.isActive).map((s) => s.storeId), [stores]);

  const heat = useMemo(() => {
    const source =
      metric === "new" ? metrics.map((item) => item.month) : scorecards.map((item) => item.month);
    const months = [...new Set(source)].sort().slice(-HEAT_MONTHS);
    let maxNew = 1;
    if (metric === "new") {
      for (const id of storeIds) {
        for (const m of months)
          maxNew = Math.max(maxNew, newReviewsOf(id, m, metrics, scorecards) ?? 0);
      }
    }
    const cells: HeatmapCell[][] = storeIds.map((id) =>
      months.map((m): HeatmapCell => {
        const card = scorecards.find((item) => item.storeId === id && item.month === m);
        if (metric === "completion") {
          const rate = card?.completionRate ?? null;
          return {
            value: rate,
            text: formatPercent(rate),
            tooltip: `${storeName(id)} · ${m}: ${formatPercent(rate)}`,
          };
        }
        if (metric === "negative") {
          const rate = card?.negativeRate ?? null;
          return {
            value: rate,
            text: formatPercent(rate),
            tooltip: `${storeName(id)} · ${m}: ${formatPercent(rate, 1)}`,
          };
        }
        const count = newReviewsOf(id, m, metrics, scorecards);
        return {
          value: count,
          text: formatNumber(count),
          tooltip: `${storeName(id)} · ${m}: ${formatNumber(count)}`,
        };
      }),
    );
    return { months, cells, maxNew };
  }, [metric, metrics, scorecards, storeIds, storeName]);

  // Single-month ranking: the selected month per store, with the change vs the month before.
  const monthRanking = useMemo(() => {
    const months = [...new Set([...metrics, ...scorecards].map((item) => item.month))];
    const prev = previousMonth(month, [...months, month]);
    const valueOf = (id: string, m: string): number | null => {
      const card = scorecards.find((item) => item.storeId === id && item.month === m);
      if (metric === "completion") return card?.completionRate ?? null;
      if (metric === "negative") return card?.negativeRate ?? null;
      return newReviewsOf(id, m, metrics, scorecards);
    };
    const isRate = metric !== "new";
    const items = storeIds.flatMap((id) => {
      const now = valueOf(id, month);
      if (now === null) return [];
      const before = prev ? valueOf(id, prev) : null;
      const delta = before === null ? null : isRate ? (now - before) * 100 : now - before;
      const arrow = delta === null || delta === 0 ? "–" : delta > 0 ? "▲" : "▼";
      const color =
        metric === "completion"
          ? TONE_COLORS[resolveCompletionTone(now)]
          : metric === "negative"
            ? TONE_COLORS.red
            : "#0a0a0a";
      return [
        {
          key: id,
          label: storeName(id),
          value: isRate ? now * 100 : now,
          display: isRate ? formatPercent(now) : formatNumber(now),
          trailing:
            delta === null
              ? undefined
              : `${arrow} ${formatSigned(delta, isRate ? 1 : 0)}${isRate ? "pt" : ""}`,
          sub:
            delta === null || !prev
              ? v.noPreviousMonth
              : `${arrow} ${formatSigned(delta, isRate ? 1 : 0)}${isRate ? " pts" : ""} ${v.vsPrevious} ${prev}`,
          color,
        },
      ];
    });
    return items.sort((a, b) => b.value - a.value);
  }, [metric, month, metrics, scorecards, storeIds, storeName, v]);

  const colorFor = (value: number): string => {
    if (metric === "completion") return toneTint(value);
    if (metric === "negative") return redRamp(value / NEGATIVE_RATE_FULL_SCALE);
    return inkRamp(value / heat.maxNew);
  };

  const ratings = useMemo(() => ratingSeries(snapshots), [snapshots]);
  const sparkRows = storeIds
    .map((id) => {
      const list = ratings.get(id) ?? [];
      const recent = list.slice(-SPARK_POINTS);
      const latest = recent[recent.length - 1];
      const earlier = list[Math.max(0, list.length - 1 - DELTA_WINDOW)];
      return {
        id,
        values: recent.map((point) => point.total),
        latest: latest?.rating ?? null,
        delta:
          typeof latest?.total === "number" && typeof earlier?.total === "number"
            ? latest.total - earlier.total
            : null,
      };
    })
    .filter((row) => row.values.length > 1);

  const points: BubblePoint[] = storeIds.flatMap((id) => {
    const rating = ratings.get(id)?.at(-1)?.rating ?? null;
    const added = newReviewsOf(id, month, metrics, scorecards);
    const total =
      metrics.find((item) => item.storeId === id && item.month === month)?.endTotal ?? null;
    if (rating === null || added === null) return [];
    const card = overview.scorecards.find((item) => item.storeId === id);
    return [
      {
        key: id,
        label: storeNumber(id),
        x: rating,
        y: added,
        size: total ?? 1,
        color: TONE_COLORS[resolveCompletionTone(card?.completionRate)],
        detail: `${storeName(id)} · ${rating.toFixed(2)} · ${added} ${v.reviewsUnit}`,
      },
    ];
  });

  return (
    <div className={styles.chartGrid}>
      <ChartCard
        wide
        views={[
          {
            key: "07",
            label: v.tabHeat,
            index: "07",
            title: v.heatTitle,
            render: () => (
              <>
                <>
                  <div className={styles.chartActions}>
                    <div className={styles.segmented} role="group" aria-label={v.viewAllMonths}>
                      {(
                        [
                          ["months", v.viewAllMonths],
                          ["month", `${v.viewCurrentMonth} · ${month}`],
                        ] as const
                      ).map(([key, text]) => (
                        <button
                          key={key}
                          type="button"
                          className={`${styles.segment} ${view === key ? styles.segmentActive : ""}`}
                          aria-pressed={view === key}
                          onClick={() => setView(key)}
                        >
                          {text}
                        </button>
                      ))}
                    </div>
                    <div className={styles.segmented} role="group" aria-label={v.heatTitle}>
                      {(
                        [
                          ["completion", v.heatCompletion],
                          ["negative", v.heatNegRate],
                          ["new", v.heatNew],
                        ] as const
                      ).map(([key, text]) => (
                        <button
                          key={key}
                          type="button"
                          className={`${styles.segment} ${metric === key ? styles.segmentActive : ""}`}
                          aria-pressed={metric === key}
                          onClick={() => setMetric(key)}
                        >
                          {text}
                        </button>
                      ))}
                    </div>
                  </div>
                  {view === "month" ? (
                    monthRanking.length ? (
                      <BarList
                        items={monthRanking}
                        max={metric === "completion" ? COMPLETION_BAR_MAX_PERCENT : undefined}
                        marker={metric === "completion" ? { value: 100, label: "100%" } : undefined}
                        valueWidth={110}
                        label={v.heatTitle}
                      />
                    ) : (
                      <p className={styles.chartEmpty}>{v.noData}</p>
                    )
                  ) : heat.months.length ? (
                    <Heatmap
                      rows={storeIds.map((id) => ({
                        key: id,
                        label: storeName(id),
                        href: `/dashboard/reviews/store/?store=${encodeURIComponent(id)}`,
                      }))}
                      cols={heat.months.map((m) => ({
                        key: m,
                        label: `${m.slice(2, 4)}/${m.slice(5)}`,
                      }))}
                      cells={heat.cells}
                      colorFor={colorFor}
                      label={v.heatTitle}
                    />
                  ) : (
                    <p className={styles.chartEmpty}>{v.noData}</p>
                  )}
                </>
              </>
            ),
          },
          {
            key: "08",
            label: v.tabRating,
            index: "08",
            title: v.ratingTitle,
            hint: v.ratingHint,
            render: () => (
              <>
                {sparkRows.length ? (
                  <ul className={styles.sparkGrid}>
                    {sparkRows.map((row) => (
                      <li key={row.id} className={styles.sparkCell}>
                        <span className={styles.sparkName}>{storeName(row.id)}</span>
                        <span className={styles.sparkValue}>{formatNumber(row.latest, 1)}★</span>
                        <span
                          className={`${styles.sparkDelta} ${(row.delta ?? 0) > 0 ? styles.up : ""}`}
                        >
                          {formatSigned(row.delta)}
                        </span>
                        <Sparkline
                          values={row.values}
                          width={110}
                          height={30}
                          label={storeName(row.id)}
                        />
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className={styles.chartEmpty}>{v.noData}</p>
                )}
              </>
            ),
          },
          {
            key: "09",
            label: v.tabPosition,
            index: "09",
            title: `${v.positionTitle} · ${month}`,
            hint: v.positionHint,
            render: () => (
              <>
                {points.length ? (
                  <Bubble
                    points={points}
                    xLabel={v.ratingAxis}
                    yLabel={v.newAxis}
                    formatX={(value) => value.toFixed(1)}
                    label={v.positionTitle}
                  />
                ) : (
                  <p className={styles.chartEmpty}>{v.noData}</p>
                )}
              </>
            ),
          },
        ]}
        title={v.heatTitle}
      />
    </div>
  );
}
