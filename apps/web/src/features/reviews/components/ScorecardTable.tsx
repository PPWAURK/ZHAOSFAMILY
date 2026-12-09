import type { ReactNode } from "react";

import type { GoogleScorecardItem } from "@zhao/types";

import { useReviews } from "../hooks/ReviewsContext";
import styles from "../reviews.module.css";
import {
  formatNumber,
  formatPercent,
  resolveCompletionTone,
  type CompletionTone,
} from "../utils/format";

const TONE_CLASS: Record<CompletionTone, string> = {
  green: styles.toneGreen,
  yellow: styles.toneYellow,
  red: styles.toneRed,
  none: "",
};

type ScorecardTableProps = {
  items: GoogleScorecardItem[];
  actionsHeader?: string;
  renderActions?: (item: GoogleScorecardItem) => ReactNode;
};

export default function ScorecardTable({
  items,
  actionsHeader,
  renderActions,
}: ScorecardTableProps) {
  const { t } = useReviews();
  const o = t.overview;

  return (
    <div className={styles.tableWrap}>
      <table className={styles.table}>
        <thead>
          <tr>
            <th>{t.common.store}</th>
            <th>{o.newReviews}</th>
            <th>{o.target}</th>
            <th>{o.completion}</th>
            <th>{o.negatives}</th>
            <th>{o.negativeRate}</th>
            <th>{o.penalty}</th>
            <th>{o.bonus}</th>
            <th>{o.googleScore}</th>
            <th>{o.cases}</th>
            <th>{o.caseScore}</th>
            <th>{o.totalScore}</th>
            {renderActions ? <th>{actionsHeader}</th> : null}
          </tr>
        </thead>
        <tbody>
          {items.map((item) => (
            <tr key={item.id}>
              <td className={styles.strong}>
                {item.storeName}
                <span className={styles.muted}> {item.storeId}</span>
              </td>
              <td>{formatNumber(item.newReviews)}</td>
              <td>{formatNumber(item.reviewTarget)}</td>
              <td>
                <span
                  className={`${styles.badge} ${TONE_CLASS[resolveCompletionTone(item.completionRate)]}`}
                >
                  {formatPercent(item.completionRate)}
                </span>
              </td>
              <td>{formatNumber(item.negativeCount)}</td>
              <td>{formatPercent(item.negativeRate, 1)}</td>
              <td>{formatNumber(item.reviewPenalty, 1)}</td>
              <td>{formatNumber(item.targetBonus, 1)}</td>
              <td>{formatNumber(item.googleScore, 1)}</td>
              <td>{formatNumber(item.caseCount)}</td>
              <td>{formatNumber(item.caseScore, 1)}</td>
              <td className={styles.strong}>{formatNumber(item.totalScore, 1)}</td>
              {renderActions ? <td>{renderActions(item)}</td> : null}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
