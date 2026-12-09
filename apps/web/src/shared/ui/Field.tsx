"use client";

import { createContext, useContext, useId } from "react";
import type { ReactNode } from "react";

import styles from "./ui.module.css";

type FieldContextValue = { controlId: string; labelId: string };

const FieldContext = createContext<FieldContextValue | null>(null);

/** Ids a control inside a <Field> should use so the label stays associated. */
export function useFieldIds(): FieldContextValue | null {
  return useContext(FieldContext);
}

type FieldProps = {
  label: ReactNode;
  children: ReactNode;
  hint?: ReactNode;
  error?: ReactNode;
  className?: string;
};

export default function Field({ label, children, hint, error, className }: FieldProps) {
  const base = useId();
  const ids = { controlId: `${base}-control`, labelId: `${base}-label` };
  return (
    <FieldContext.Provider value={ids}>
      <div className={`${styles.field} ${className ?? ""}`}>
        <label id={ids.labelId} htmlFor={ids.controlId} className={styles.fieldLabel}>
          {label}
        </label>
        {children}
        {hint ? <span className={styles.fieldHint}>{hint}</span> : null}
        {error ? (
          <span className={styles.fieldError} role="alert">
            {error}
          </span>
        ) : null}
      </div>
    </FieldContext.Provider>
  );
}
