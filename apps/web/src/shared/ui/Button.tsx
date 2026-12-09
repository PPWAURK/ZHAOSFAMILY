"use client";

import type { ButtonHTMLAttributes } from "react";

import styles from "./ui.module.css";

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "primary" | "ghost";
};

export default function Button({
  variant = "ghost",
  type = "button",
  className,
  ...rest
}: ButtonProps) {
  const variantClass = variant === "primary" ? styles.buttonPrimary : styles.buttonGhost;
  return (
    <button
      type={type}
      className={`${styles.button} ${variantClass} ${className ?? ""}`}
      {...rest}
    />
  );
}
