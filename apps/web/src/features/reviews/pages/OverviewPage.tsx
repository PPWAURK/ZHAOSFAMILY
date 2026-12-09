"use client";

import BehaviourSection from "../components/overview/BehaviourSection";
import CategorySection from "../components/overview/CategorySection";
import CompareSection from "../components/overview/CompareSection";
import OverviewKpis from "../components/overview/OverviewKpis";
import RecapCards from "../components/overview/RecapCards";
import TrendSection from "../components/overview/TrendSection";
import MonthSelect from "../components/MonthSelect";
import QueryState from "../components/QueryState";
import ReviewsFrame from "../components/ReviewsFrame";
import SectionHeading from "../components/SectionHeading";
import { useReviews } from "../hooks/ReviewsContext";
import { useMonthSelection } from "../hooks/useMonthSelection";
import { useOverviewData } from "../hooks/useOverviewData";
import styles from "../reviews.module.css";

function OverviewContent() {
  const { t } = useReviews();
  const {
    months,
    month,
    setMonth,
    error: monthError,
    isLoading: monthLoading,
  } = useMonthSelection();
  const { data, isLoading, error } = useOverviewData(month);

  return (
    <>
      {data && month ? (
        <div className={styles.kpiBlock}>
          <OverviewKpis data={data} month={month} />
        </div>
      ) : null}
      <div className={styles.toolbar}>
        <MonthSelect months={months} value={month} onChange={setMonth} />
        <p className={styles.hint}>{t.overview.legend}</p>
      </div>
      <QueryState
        isLoading={monthLoading || isLoading}
        isError={Boolean(monthError ?? error)}
        isEmpty={!data || !month || data.overview.scorecards.length === 0}
      >
        {data && month ? (
          <>
            <SectionHeading
              index="A"
              title={`${t.viz.recapTitle} · ${month}`}
              hint={t.viz.recapHint}
            />
            <RecapCards data={data} />
            <SectionHeading index="B" title={`${t.viz.trendTitle} / ${t.viz.completionTitle}`} />
            <TrendSection data={data} month={month} />
            <SectionHeading index="C" title={t.viz.categoryStoreTitle} />
            <CategorySection data={data} month={month} />
            <SectionHeading index="D" title={t.viz.heatTitle} />
            <CompareSection data={data} month={month} />
            <SectionHeading index="E" title={t.viz.weekdayTitle} />
            <BehaviourSection data={data} />
          </>
        ) : null}
      </QueryState>
    </>
  );
}

export default function OverviewPage() {
  return (
    <ReviewsFrame tab="overview">
      <OverviewContent />
    </ReviewsFrame>
  );
}
