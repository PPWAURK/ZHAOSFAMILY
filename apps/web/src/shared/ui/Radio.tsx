"use client";

import type { InputHTMLAttributes, ReactNode } from "react";

import styles from "./ui.module.css";

type RadioProps = Omit<InputHTMLAttributes<HTMLInputElement>, "type" | "onChange"> & {
  label?: ReactNode;
  onChange: () => void;
};

/** Single radio button; group several with the same `name`, or use <RadioGroup>. */
export default function Radio({ label, onChange, className, ...rest }: RadioProps) {
  return (
    <label className={`${styles.choice} ${className ?? ""}`}>
      <input type="radio" className={styles.choiceInput} onChange={onChange} {...rest} />
      <span className={`${styles.choiceMark} ${styles.radioMark}`} aria-hidden="true" />
      {label ? <span>{label}</span> : null}
    </label>
  );
}
