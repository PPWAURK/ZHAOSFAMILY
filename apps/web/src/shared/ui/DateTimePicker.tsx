"use client";

import DatePicker from "./DatePicker";
import styles from "./ui.module.css";

type DateTimePickerProps = {
  /** Local "YYYY-MM-DDTHH:mm", or "" when empty. */
  value: string;
  onChange: (value: string) => void;
  locale?: string;
  todayLabel?: string;
  clearLabel?: string;
  className?: string;
  "aria-label"?: string;
};

const DEFAULT_TIME = "00:00";

/** Date popover plus a native time input, combined into one local datetime string. */
export default function DateTimePicker({
  value,
  onChange,
  className,
  "aria-label": ariaLabel,
  ...pickerText
}: DateTimePickerProps) {
  const [date = "", time = ""] = value.split("T");

  function changeDate(nextDate: string): void {
    onChange(nextDate ? `${nextDate}T${time || DEFAULT_TIME}` : "");
  }

  function changeTime(nextTime: string): void {
    if (date) onChange(`${date}T${nextTime || DEFAULT_TIME}`);
  }

  return (
    <div className={`${styles.dateTime} ${className ?? ""}`}>
      <DatePicker {...pickerText} aria-label={ariaLabel} value={date} onChange={changeDate} />
      <input
        type="time"
        className={`${styles.input} ${styles.timeInput}`}
        aria-label={ariaLabel ? `${ariaLabel} (time)` : undefined}
        value={time}
        disabled={!date}
        onChange={(event) => changeTime(event.target.value)}
      />
    </div>
  );
}
