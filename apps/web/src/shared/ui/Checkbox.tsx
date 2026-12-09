"use client";

import type { InputHTMLAttributes, ReactNode } from "react";

import styles from "./ui.module.css";

type CheckboxProps = Omit<InputHTMLAttributes<HTMLInputElement>, "type" | "onChange"> & {
  /** Optional: omit for bare table/row selectors and pass aria-label instead. */
  label?: ReactNode;
  onChange: (checked: boolean) => void;
};

export default function Checkbox({ label, onChange, className, ...rest }: CheckboxProps) {
  return (
    <label className={`${styles.choice} ${className ?? ""}`}>
      <input
        type="checkbox"
        className={styles.choiceInput}
        onChange={(event) => onChange(event.target.checked)}
        {...rest}
      />
      <span className={`${styles.choiceMark} ${styles.checkMark}`} aria-hidden="true" />
      {label ? <span>{label}</span> : null}
    </label>
  );
}
