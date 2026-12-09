"use client";

import type { InputHTMLAttributes, ReactNode } from "react";

import styles from "./ui.module.css";

type SwitchProps = Omit<InputHTMLAttributes<HTMLInputElement>, "type" | "onChange"> & {
  label?: ReactNode;
  onChange: (checked: boolean) => void;
};

/** On/off toggle: a checkbox with role="switch" and a track + thumb skin. */
export default function Switch({ label, onChange, className, ...rest }: SwitchProps) {
  return (
    <label className={`${styles.choice} ${className ?? ""}`}>
      <input
        type="checkbox"
        role="switch"
        className={styles.choiceInput}
        onChange={(event) => onChange(event.target.checked)}
        {...rest}
      />
      <span className={styles.switchTrack} aria-hidden="true" />
      {label ? <span>{label}</span> : null}
    </label>
  );
}
