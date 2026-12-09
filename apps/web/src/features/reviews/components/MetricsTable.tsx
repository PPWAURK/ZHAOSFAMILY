import type { ReactNode } from "react";

import type { GoogleMonthlyMetricItem } from "@zhao/types";

import { useReviews } from "../hooks/ReviewsContext";
import styles from "../reviews.module.css";
import {
  formatNumber,
  formatPercent,
  formatSigned,
  formatText,
  shortStoreName,
} from "../utils/format";

type MetricsTableProps = {
  items: GoogleMonthlyMetricItem[];
  /** Overview keeps the table compact (no start total / new-by-date columns). */
  detailed?: boolean;
  actionsHeader?: string;
  renderActions?: (item: GoogleMonthlyMetricItem) => ReactNode;
};

export default function MetricsTable({
  items,
  detailed = false,
  actionsHeader,
  renderActions,
}: MetricsTableProps) {
  const { t } = useReviews();
  const o = t.overview;

  return (
    <div className={styles.tableWrap}>
      <table className={styles.table}>
        <thead>
          <tr>
            <th>{t.common.store}</th>
            {detailed ? <th>{t.metrics.startTotal}</th> : null}
            <th>{o.endTotal}</th>
            <th>{o.netGrowth}</th>
            {detailed ? <th>{t.metrics.newByDate}</th> : null}
            <th>{o.growthRate}</th>
            <th>{o.avgRating}</th>
            <th>{o.ratingDelta}</th>
            <th>{o.quality}</th>
            <th>{o.anomaly}</th>
            {renderActions ? <th>{actionsHeader}</th> : null}
          </tr>
        </thead>
        <tbody>
          {items.map((item) => (
            <tr key={item.id}>
              <td className={styles.strong}>{shortStoreName(item.storeName)}</td>
              {detailed ? <td>{formatNumber(item.startTotal)}</td> : null}
              <td>{formatNumber(item.endTotal)}</td>
              <td>{formatSigned(item.netGrowth)}</td>
              {detailed ? <td>{formatNumber(item.newReviewsByDate)}</td> : null}
              <td>{formatPercent(item.growthRate, 1)}</td>
              <td>{formatNumber(item.avgRatingEnd, 2)}</td>
              <td>{formatSigned(item.ratingDelta, 2)}</td>
              <td>{formatText(item.dataQuality)}</td>
              <td className={styles.wrap}>{formatText(item.anomalyNote)}</td>
              {renderActions ? <td>{renderActions(item)}</td> : null}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
