import type { ReactNode } from "react";

import Sparkline from "./Sparkline";
import styles from "./charts.module.css";

type KpiTileProps = {
  label: string;
  value: string;
  /** Pre-formatted change, e.g. "+12" or "-0.1". */
  delta?: string | null;
  /** Whether the change is good news, bad news, or neutral. */
  deltaTone?: "good" | "bad" | "flat";
  deltaLabel?: string;
  trend?: (number | null)[];
  note?: ReactNode;
};

export default function KpiTile({
  label,
  value,
  delta,
  deltaTone = "flat",
  deltaLabel,
  trend,
  note,
}: KpiTileProps) {
  const toneClass =
    deltaTone === "good"
      ? styles.deltaGood
      : deltaTone === "bad"
        ? styles.deltaBad
        : styles.deltaFlat;
  return (
    <div className={styles.kpi}>
      <span className={styles.kpiLabel}>{label}</span>
      <div className={styles.kpiMain}>
        <span className={styles.kpiValue}>{value}</span>
        {trend && trend.length > 1 ? <Sparkline values={trend} label={label} fill /> : null}
      </div>
      <div className={styles.kpiFoot}>
        {delta ? <span className={`${styles.delta} ${toneClass}`}>{delta}</span> : null}
        {deltaLabel ? <span className={styles.kpiNote}>{deltaLabel}</span> : null}
        {note ? <span className={styles.kpiNote}>{note}</span> : null}
      </div>
    </div>
  );
}
