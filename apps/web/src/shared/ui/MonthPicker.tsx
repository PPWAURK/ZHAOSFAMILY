"use client";

import { useCallback, useRef, useState } from "react";

import { useFieldIds } from "./Field";
import styles from "./ui.module.css";
import { useDismissOnOutsidePress } from "./useDismiss";
import { usePopoverStyle } from "./usePopoverStyle";

type MonthPickerProps = {
  /** "YYYY-MM", or "" when empty. */
  value: string;
  onChange: (value: string) => void;
  locale?: string;
  placeholder?: string;
  className?: string;
  id?: string;
  "aria-label"?: string;
};

const pad = (n: number): string => String(n).padStart(2, "0");

export default function MonthPicker({
  value,
  onChange,
  locale = "fr-FR",
  placeholder = "—",
  className,
  id,
  "aria-label": ariaLabel,
}: MonthPickerProps) {
  const ids = useFieldIds();
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  const [year, setYear] = useState(() => Number(value.slice(0, 4)) || new Date().getFullYear());

  const close = useCallback((): void => setOpen(false), []);
  useDismissOnOutsidePress(rootRef, open, close);
  const popoverStyle = usePopoverStyle(triggerRef, open, 200, close);

  const formatter = new Intl.DateTimeFormat(locale, { month: "short" });
  const selectedYear = Number(value.slice(0, 4));
  const selectedMonth = Number(value.slice(5, 7));

  function toggle(): void {
    if (!open) setYear(Number(value.slice(0, 4)) || new Date().getFullYear());
    setOpen(!open);
  }

  function pick(monthIndex: number): void {
    onChange(`${year}-${pad(monthIndex + 1)}`);
    setOpen(false);
  }

  return (
    <div ref={rootRef} className={`${styles.popRoot} ${className ?? ""}`}>
      <button
        ref={triggerRef}
        type="button"
        id={id ?? ids?.controlId}
        className={`${styles.input} ${styles.trigger}`}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-labelledby={ids?.labelId}
        aria-label={ids ? undefined : ariaLabel}
        onClick={toggle}
      >
        <span className={value ? "" : styles.placeholder}>{value || placeholder}</span>
        <span className={styles.calendarIcon} aria-hidden="true" />
      </button>
      {open && popoverStyle ? (
        <div
          style={popoverStyle}
          className={`${styles.popover} ${styles.calendar}`}
          role="dialog"
          aria-label={String(year)}
        >
          <div className={styles.calendarHead}>
            <button
              type="button"
              className={styles.calendarNav}
              onClick={() => setYear(year - 1)}
              aria-label="‹"
            >
              ‹
            </button>
            <strong>{year}</strong>
            <button
              type="button"
              className={styles.calendarNav}
              onClick={() => setYear(year + 1)}
              aria-label="›"
            >
              ›
            </button>
          </div>
          <div className={styles.monthGrid}>
            {Array.from({ length: 12 }, (_, index) => (
              <button
                key={index}
                type="button"
                aria-pressed={year === selectedYear && index + 1 === selectedMonth}
                className={[
                  styles.calendarDay,
                  year === selectedYear && index + 1 === selectedMonth
                    ? styles.calendarDaySelected
                    : "",
                ].join(" ")}
                onClick={() => pick(index)}
              >
                {formatter.format(new Date(2024, index, 1))}
              </button>
            ))}
          </div>
        </div>
      ) : null}
    </div>
  );
}
