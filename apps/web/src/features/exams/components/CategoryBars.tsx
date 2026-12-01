import styles from "./CategoryBars.module.css";

export type CategoryBarRow = {
  key: string | number;
  nameZh: string;
  nameFr: string | null;
  count: number;
};

/** Horizontal bar list: each row's bar is scaled to the largest count. */
export default function CategoryBars({ rows }: { rows: readonly CategoryBarRow[] }) {
  const max = Math.max(1, ...rows.map((r) => r.count));
  const total = rows.reduce((sum, r) => sum + r.count, 0);
  return (
    <ul className={styles.list}>
      {rows.map((row) => (
        <li key={row.key} className={styles.row}>
          <div className={styles.label}>
            <span className={styles.nameZh}>{row.nameZh}</span>
            {row.nameFr ? <span className={styles.nameFr}>{row.nameFr}</span> : null}
          </div>
          <div className={styles.track}>
            <div className={styles.bar} style={{ width: `${(row.count / max) * 100}%` }} />
          </div>
          <div className={styles.value}>
            <strong>{row.count}</strong>
            <span>{total > 0 ? `${Math.round((row.count / total) * 100)}%` : ""}</span>
          </div>
        </li>
      ))}
    </ul>
  );
}
