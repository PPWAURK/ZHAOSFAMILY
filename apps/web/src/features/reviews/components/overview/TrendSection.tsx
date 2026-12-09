"use client";

import { useMemo, useState, type ReactNode } from "react";

import { Button, Switch } from "@/shared/ui";

import BarList from "../../charts/BarList";
import ChartCard from "../../charts/ChartCard";
import Legend from "../../charts/Legend";
import LineChart, { type LineSeries } from "../../charts/LineChart";
import StackedBars from "../../charts/StackedBars";
import { STAR_COLORS, STORE_PALETTE, TONE_COLORS } from "../../charts/palette";
import { useReviews } from "../../hooks/ReviewsContext";
import type { OverviewData } from "../../hooks/useOverviewData";
import styles from "../../reviews.module.css";
import { monthTick } from "../../utils/chart-format";
import { formatNumber, formatPercent, resolveCompletionTone } from "../../utils/format";
import { monthAxis, newReviewsOf } from "../../utils/overview-model";

const COMPLETION_BAR_MAX_PERCENT = 200;

type TrendSectionProps = { data: OverviewData; month: string };

export default function TrendSection({ data, month }: TrendSectionProps) {
  const { t, stores, storeName } = useReviews();
  const { metrics, scorecards, overview } = data;
  const v = t.viz;

  const allMonths = useMemo(() => monthAxis(metrics, scorecards), [metrics, scorecards]);
  // Drop the leading months where no store has data yet (history starts mid-year).
  const months = useMemo(() => {
    const firstWithData = allMonths.findIndex((m) =>
      stores.some((store) => (newReviewsOf(store.storeId, m, metrics, scorecards) ?? 0) > 0),
    );
    const start =
      firstWithData < 0 ? 0 : Math.min(firstWithData, Math.max(allMonths.length - 3, 0));
    return allMonths.slice(start);
  }, [allMonths, stores, metrics, scorecards]);
  const storeIds = useMemo(
    () => stores.filter((store) => store.isActive).map((store) => store.storeId),
    [stores],
  );
  const [logScale, setLogScale] = useState(false);
  const [active, setActive] = useState<ReadonlySet<string>>(() => new Set(storeIds));

  const colorOf = (storeId: string): string =>
    STORE_PALETTE[storeIds.indexOf(storeId) % STORE_PALETTE.length] ?? "#6c6c6c";

  const series: LineSeries[] = storeIds
    .filter((storeId) => active.has(storeId))
    .map((storeId) => ({
      key: storeId,
      name: storeName(storeId),
      color: colorOf(storeId),
      values: months.map((m) => newReviewsOf(storeId, m, metrics, scorecards)),
    }));

  const allSelected = active.size === storeIds.length;

  function toggleAll(): void {
    setActive(allSelected ? new Set() : new Set(storeIds));
  }

  function toggle(storeId: string): void {
    setActive((prev) => {
      const next = new Set(prev);
      if (next.has(storeId)) next.delete(storeId);
      else next.add(storeId);
      return next;
    });
  }

  const cards = [...overview.scorecards];
  const completion = cards
    .filter((card) => card.completionRate !== null)
    .sort((a, b) => (b.completionRate ?? 0) - (a.completionRate ?? 0))
    .map((card) => ({
      key: card.storeId,
      label: card.storeName,
      sub: `${formatNumber(card.newReviews)} / ${formatNumber(card.reviewTarget)}`,
      value: (card.completionRate ?? 0) * 100,
      display: formatPercent(card.completionRate),
      color: TONE_COLORS[resolveCompletionTone(card.completionRate)],
    }));

  const renderLegend = (extra?: ReactNode): ReactNode => (
    <>
      <Legend
        items={storeIds.map((storeId) => ({
          key: storeId,
          label: storeName(storeId),
          color: colorOf(storeId),
        }))}
        active={active}
        onToggle={toggle}
      />
      <div className={styles.chartControls}>
        <Button onClick={toggleAll}>{allSelected ? v.clearAll : v.selectAll}</Button>
        {extra}
      </div>
    </>
  );

  const negativeSeries: LineSeries[] = series.map((item) => ({
    ...item,
    values: months.map((m) => {
      const rate = scorecards.find(
        (card) => card.storeId === item.key && card.month === m,
      )?.negativeRate;
      return rate === null || rate === undefined ? null : rate * 100;
    }),
  }));

  const monthRatings = (data.insights?.ratingByMonth ?? []).filter((row) => row.month === month);
  const shownStars = [1, 2, 3].filter((star) =>
    monthRatings.some((row) => active.has(row.storeId) && (row.counts[star - 1] ?? 0) > 0),
  );
  const starRows = storeIds
    .filter((storeId) => active.has(storeId))
    .map((storeId) => {
      const counts = monthRatings.find((row) => row.storeId === storeId)?.counts ?? [];
      return {
        key: storeId,
        label: storeName(storeId),
        segments: shownStars.map((star) => ({
          key: String(star),
          name: `${star}★`,
          value: counts[star - 1] ?? 0,
          color: STAR_COLORS[star - 1] ?? "#999",
        })),
      };
    })
    .filter((row) => row.segments.some((segment) => segment.value > 0));

  return (
    <div className={styles.chartGrid}>
      <ChartCard
        wide
        views={[
          {
            key: "01",
            label: v.tabTrend,
            index: "01",
            title: v.trendTitle,
            hint: v.trendHint,
            render: () => (
              <>
                {renderLegend(
                  <Switch label={v.logScale} checked={logScale} onChange={setLogScale} />,
                )}
                {series.length > 0 && months.length > 1 ? (
                  <LineChart
                    labels={months.map((m, i) => monthTick(m, months[i - 1]))}
                    series={series.map((item) => ({ ...item, name: item.name }))}
                    height={280}
                    logScale={logScale}
                    label={v.trendTitle}
                  />
                ) : (
                  <p className={styles.chartEmpty}>{v.noData}</p>
                )}
              </>
            ),
          },
          {
            key: "02",
            label: v.tabCompletion,
            index: "02",
            title: `${v.completionTitle} · ${month}`,
            hint: v.completionHint,
            render: () => (
              <>
                {completion.length ? (
                  <BarList
                    items={completion}
                    max={COMPLETION_BAR_MAX_PERCENT}
                    marker={{ value: 100, label: "100%" }}
                    label={v.completionTitle}
                  />
                ) : (
                  <p className={styles.chartEmpty}>{v.noData}</p>
                )}
              </>
            ),
          },
          {
            key: "03",
            label: v.tabNegRate,
            index: "03",
            title: v.negRateTitle,
            hint: v.negRateHint,
            render: () => (
              <>
                {renderLegend()}
                {negativeSeries.length > 0 && months.length > 1 ? (
                  <LineChart
                    labels={months.map((m, i) => monthTick(m, months[i - 1]))}
                    series={negativeSeries}
                    height={280}
                    formatValue={(value) => `${value.toFixed(1)}%`}
                    label={v.negRateTitle}
                  />
                ) : (
                  <p className={styles.chartEmpty}>{v.noData}</p>
                )}
              </>
            ),
          },
          {
            key: "04",
            label: v.tabStarShare,
            index: "04",
            title: `${v.starShareTitle} · ${month}`,
            hint: v.starShareHint,
            render: () => (
              <>
                {renderLegend()}
                {starRows.length > 0 ? (
                  <>
                    <Legend
                      items={shownStars.map((star) => ({
                        key: String(star),
                        label: `${star}★`,
                        color: STAR_COLORS[star - 1] ?? "#999",
                      }))}
                    />
                    <StackedBars rows={starRows} normalize label={v.starShareTitle} />
                  </>
                ) : (
                  <p className={styles.chartEmpty}>{v.noData}</p>
                )}
              </>
            ),
          },
        ]}
        title={v.trendTitle}
      />
    </div>
  );
}
