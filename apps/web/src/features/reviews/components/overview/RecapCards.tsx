"use client";

import Link from "next/link";

import { TONE_COLORS } from "../../charts/palette";
import { useReviews } from "../../hooks/ReviewsContext";
import type { OverviewData } from "../../hooks/useOverviewData";
import styles from "../../reviews.module.css";
import { formatNumber, formatPercent, resolveCompletionTone } from "../../utils/format";

type RecapCardsProps = { data: OverviewData };

export default function RecapCards({ data }: RecapCardsProps) {
  const { t } = useReviews();
  const v = t.viz;
  const cards = [...data.overview.scorecards].sort((a, b) => a.storeId.localeCompare(b.storeId));

  return (
    <ul className={styles.recapGrid}>
      {cards.map((card) => {
        const tone = resolveCompletionTone(card.completionRate);
        return (
          <li key={card.id}>
            <Link
              href={`/dashboard/reviews/store/?store=${encodeURIComponent(card.storeId)}`}
              className={styles.recapCard}
            >
              <span className={styles.recapHead}>
                <i className={styles.recapDot} style={{ background: TONE_COLORS[tone] }} />
                <b>{card.storeName}</b>
                <small>{card.storeId}</small>
              </span>
              <span className={styles.recapMain}>
                {formatNumber(card.newReviews)} <em>{v.newReviews}</em>
              </span>
              <span className={styles.recapMeta}>
                {v.kpiCompletion} {formatPercent(card.completionRate)}
              </span>
              <span className={styles.recapMeta}>
                {card.negativeCount
                  ? `${card.negativeCount} ${v.negatives} · ${formatPercent(card.negativeRate, 1)}`
                  : v.noNegative}
              </span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
