"use client";

import { useId } from "react";
import type { ReactNode } from "react";

import Radio from "./Radio";
import styles from "./ui.module.css";
import type { UiOption } from "./types";

type RadioGroupProps = {
  legend: ReactNode;
  options: UiOption[];
  value: string;
  onChange: (value: string) => void;
  className?: string;
};

export default function RadioGroup({
  legend,
  options,
  value,
  onChange,
  className,
}: RadioGroupProps) {
  const name = useId();
  return (
    <fieldset className={`${styles.radioGroup} ${className ?? ""}`}>
      <legend className={styles.fieldLabel}>{legend}</legend>
      <div className={styles.radioRow}>
        {options.map((option) => (
          <Radio
            key={option.value}
            name={name}
            value={option.value}
            label={option.label}
            checked={option.value === value}
            disabled={option.disabled}
            onChange={() => onChange(option.value)}
          />
        ))}
      </div>
    </fieldset>
  );
}
