import type { GoogleCategoryTally, GoogleReviewCategory } from "@zhao/types";

import { REVIEW_CATEGORIES } from "../constants/reviews-constants";
import { useReviews } from "../hooks/ReviewsContext";
import styles from "../reviews.module.css";

const SEGMENT_CLASS: Record<GoogleReviewCategory, string> = {
  SERVICE: styles.catService,
  AMBIANCE: styles.catAmbiance,
  QUALITE: styles.catQualite,
  HYGIENE: styles.catHygiene,
  SECURITE_ALIMENTAIRE: styles.catSecurite,
  INDISPONIBLE: styles.catIndisponible,
};

export default function CategoryTally({ items }: { items: GoogleCategoryTally[] }) {
  const { t, storeName } = useReviews();
  const maxTotal = Math.max(1, ...items.map((item) => item.total));

  return (
    <div>
      <ul className={styles.legend}>
        {REVIEW_CATEGORIES.map((category) => (
          <li key={category}>
            <span className={`${styles.swatch} ${SEGMENT_CLASS[category]}`} />
            {t.categories[category]}
          </li>
        ))}
      </ul>
      <div className={styles.tally}>
        {items.map((item) => (
          <div key={item.storeId} className={styles.tallyRow}>
            <span className={styles.tallyName}>{storeName(item.storeId)}</span>
            <div className={styles.tallyTrack}>
              <div
                className={styles.tallyBar}
                style={{ width: `${(item.total / maxTotal) * 100}%` }}
              >
                {REVIEW_CATEGORIES.map((category) => {
                  const count = item.byCategory[category] ?? 0;
                  if (count === 0) return null;
                  return (
                    <span
                      key={category}
                      className={`${styles.tallySegment} ${SEGMENT_CLASS[category]}`}
                      style={{ flexGrow: count }}
                      title={`${t.categories[category]}: ${count}`}
                    >
                      {count}
                    </span>
                  );
                })}
              </div>
            </div>
            <span className={styles.tallyTotal}>{item.total}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
