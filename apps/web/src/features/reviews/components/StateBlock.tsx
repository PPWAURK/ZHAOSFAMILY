import type { ReactNode } from "react";

import styles from "../reviews.module.css";

type StateBlockProps = {
  tone?: "info" | "error";
  children: ReactNode;
};

export default function StateBlock({ tone = "info", children }: StateBlockProps) {
  return (
    <div className={tone === "error" ? styles.stateError : styles.state} role="status">
      {children}
    </div>
  );
}
