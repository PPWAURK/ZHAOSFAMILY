"use client";

import { useCallback, useRef, useState } from "react";
import type { KeyboardEvent } from "react";

import {
  buildMonthGrid,
  monthTitle,
  parseIso,
  shiftDay,
  todayIso,
  weekdayLabels,
} from "./date-utils";
import { useFieldIds } from "./Field";
import styles from "./ui.module.css";
import { useDismissOnOutsidePress } from "./useDismiss";
import { usePopoverStyle } from "./usePopoverStyle";

type DatePickerProps = {
  /** ISO "YYYY-MM-DD", or "" when empty. */
  value: string;
  onChange: (value: string) => void;
  locale?: string;
  todayLabel?: string;
  clearLabel?: string;
  placeholder?: string;
  /** Inclusive ISO bounds; days outside are not selectable. */
  min?: string;
  max?: string;
  disabled?: boolean;
  className?: string;
  id?: string;
  "aria-label"?: string;
};

export default function DatePicker({
  value,
  onChange,
  locale = "fr-FR",
  todayLabel = "Today",
  clearLabel = "Clear",
  placeholder = "—",
  min,
  max,
  disabled = false,
  className,
  id,
  "aria-label": ariaLabel,
}: DatePickerProps) {
  const isOutOfRange = (iso: string): boolean => Boolean((min && iso < min) || (max && iso > max));
  const ids = useFieldIds();
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const gridRef = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [focusIso, setFocusIso] = useState(value || todayIso());
  const view = parseIso(focusIso) ?? parseIso(todayIso())!;

  const close = useCallback((): void => setOpen(false), []);
  useDismissOnOutsidePress(rootRef, open, close);
  const popoverStyle = usePopoverStyle(triggerRef, open, 330, close);

  function openPicker(): void {
    setFocusIso(value || todayIso());
    setOpen(true);
    requestAnimationFrame(() =>
      gridRef.current?.querySelector<HTMLElement>("[tabindex='0']")?.focus(),
    );
  }

  function pick(iso: string): void {
    onChange(iso);
    setOpen(false);
    triggerRef.current?.focus();
  }

  function moveFocus(iso: string): void {
    setFocusIso(iso);
    requestAnimationFrame(() =>
      gridRef.current?.querySelector<HTMLElement>(`[data-iso='${iso}']`)?.focus(),
    );
  }

  function shiftMonth(delta: number): void {
    const next = new Date(view.year, view.monthIndex + delta, 1);
    setFocusIso(`${next.getFullYear()}-${String(next.getMonth() + 1).padStart(2, "0")}-01`);
  }

  function handleGridKey(event: KeyboardEvent<HTMLDivElement>): void {
    const steps: Record<string, number> = {
      ArrowLeft: -1,
      ArrowRight: 1,
      ArrowUp: -7,
      ArrowDown: 7,
    };
    if (event.key === "Escape") {
      event.preventDefault();
      setOpen(false);
      triggerRef.current?.focus();
    } else if (event.key in steps) {
      event.preventDefault();
      moveFocus(shiftDay(focusIso, steps[event.key]));
    }
  }

  const days = buildMonthGrid(view.year, view.monthIndex);
  const today = todayIso();

  return (
    <div ref={rootRef} className={`${styles.popRoot} ${className ?? ""}`}>
      <button
        ref={triggerRef}
        type="button"
        id={id ?? ids?.controlId}
        className={`${styles.input} ${styles.trigger}`}
        aria-haspopup="dialog"
        aria-expanded={open}
        disabled={disabled}
        aria-labelledby={ids?.labelId}
        aria-label={ids ? undefined : ariaLabel}
        onClick={() => (open ? close() : openPicker())}
      >
        <span className={value ? "" : styles.placeholder}>{value || placeholder}</span>
        <span className={styles.calendarIcon} aria-hidden="true" />
      </button>
      {open && popoverStyle ? (
        <div
          style={popoverStyle}
          className={`${styles.popover} ${styles.calendar}`}
          role="dialog"
          aria-label={monthTitle(locale, view.year, view.monthIndex)}
        >
          <div className={styles.calendarHead}>
            <button
              type="button"
              className={styles.calendarNav}
              onClick={() => shiftMonth(-1)}
              aria-label="‹"
            >
              ‹
            </button>
            <strong>{monthTitle(locale, view.year, view.monthIndex)}</strong>
            <button
              type="button"
              className={styles.calendarNav}
              onClick={() => shiftMonth(1)}
              aria-label="›"
            >
              ›
            </button>
          </div>
          <div className={styles.calendarGrid} ref={gridRef} role="grid" onKeyDown={handleGridKey}>
            {weekdayLabels(locale).map((label) => (
              <span key={label} className={styles.calendarWeekday}>
                {label}
              </span>
            ))}
            {days.map((day) => (
              <button
                key={day.iso}
                type="button"
                data-iso={day.iso}
                tabIndex={day.iso === focusIso ? 0 : -1}
                aria-pressed={day.iso === value}
                disabled={isOutOfRange(day.iso)}
                className={[
                  styles.calendarDay,
                  day.inMonth ? "" : styles.calendarDayMuted,
                  day.iso === today ? styles.calendarDayToday : "",
                  day.iso === value ? styles.calendarDaySelected : "",
                ].join(" ")}
                onClick={() => pick(day.iso)}
              >
                {day.day}
              </button>
            ))}
          </div>
          <div className={styles.calendarFoot}>
            <button
              type="button"
              className={styles.calendarLink}
              onClick={() => pick(today)}
              disabled={isOutOfRange(today)}
            >
              {todayLabel}
            </button>
            <button type="button" className={styles.calendarLink} onClick={() => pick("")}>
              {clearLabel}
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
