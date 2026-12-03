import styles from "./PoolSummary.module.css";

export type PoolTypePart = { key: string; label: string; count: number };
export type PoolStatusPart = { key: string; label: string; count: number; tone: string };

type Props = {
  poolLabel: string;
  poolTotal: number;
  types: readonly PoolTypePart[];
  statuses: readonly PoolStatusPart[];
  statusTitle: string;
};

/** Overview header: the approved pool split by type, plus a card per review status. */
export default function PoolSummary({ poolLabel, poolTotal, types, statuses, statusTitle }: Props) {
  const typeSum = Math.max(
    1,
    types.reduce((sum, t) => sum + t.count, 0),
  );
  return (
    <div className={styles.wrap}>
      <section className={styles.hero}>
        <span className={styles.heroLabel}>{poolLabel}</span>
        <strong className={styles.heroValue}>{poolTotal}</strong>
        <div className={styles.split} aria-hidden="true">
          {types.map((t, i) => (
            <div
              key={t.key}
              className={styles[`seg${i % 3}` as "seg0"]}
              style={{ width: `${(t.count / typeSum) * 100}%` }}
            />
          ))}
        </div>
        <ul className={styles.legend}>
          {types.map((t, i) => (
            <li key={t.key}>
              <i className={styles[`dot${i % 3}` as "dot0"]} />
              {t.label}
              <b>{t.count}</b>
            </li>
          ))}
        </ul>
      </section>
      <section className={styles.statuses}>
        <span className={styles.heroLabel}>{statusTitle}</span>
        <div className={styles.statusGrid}>
          {statuses.map((s) => (
            <div key={s.key} className={styles.status}>
              <i className={styles[s.tone as "toneOk"]} />
              <span>{s.label}</span>
              <strong>{s.count}</strong>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
