"use client";

import type { InputHTMLAttributes, TextareaHTMLAttributes } from "react";

import { useFieldIds } from "./Field";
import styles from "./ui.module.css";

export function TextField({ className, id, ...rest }: InputHTMLAttributes<HTMLInputElement>) {
  const ids = useFieldIds();
  return (
    <input id={id ?? ids?.controlId} className={`${styles.input} ${className ?? ""}`} {...rest} />
  );
}

export function TextArea({ className, id, ...rest }: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  const ids = useFieldIds();
  return (
    <textarea
      id={id ?? ids?.controlId}
      className={`${styles.input} ${styles.textarea} ${className ?? ""}`}
      {...rest}
    />
  );
}
