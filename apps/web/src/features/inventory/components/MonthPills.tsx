"use client";

import styles from "@/features/inventory/inventory-tabs.module.css";

type Props = {
  months: string[];
  month: string;
  label: string;
  onSelect: (month: string) => void;
};

/** Month switch shared by the monthly grids. */
export default function MonthPills({ months, month, label, onSelect }: Props) {
  return (
    <div className={styles.monthPills} role="group" aria-label={label}>
      {months.map((m) => (
        <button
          key={m}
          type="button"
          className={`${styles.pill} ${m === month ? styles.pillActive : ""}`}
          onClick={() => onSelect(m)}
        >
          {m.slice(5)}
        </button>
      ))}
    </div>
  );
}
