"use client";

import { useEffect, useState } from "react";

import { handleGridKey } from "@/features/inventory/utils/gridKeys";
import type { CellStatus } from "@/features/inventory/utils/saveQueue";
import colors from "@/features/inventory/inventory-colors.module.css";
import styles from "@/features/inventory/inventory-tabs.module.css";

type Props = {
  /** Value shown in the cell, "" when empty. */
  text: string;
  row: number;
  col: number;
  label: string;
  status?: CellStatus;
  /** True for a price computed from the other one. */
  isDerived?: boolean;
  /** Returns false when the typed text cannot be accepted. */
  onCommit: (text: string) => boolean;
};

/** One editable cell of the marketing grid. */
export default function MarketingCell(props: Props) {
  const { text, row, col, label, status, isDerived, onCommit } = props;
  const [draft, setDraft] = useState(text);
  const [isInvalid, setIsInvalid] = useState(false);

  useEffect(() => {
    setDraft(text);
  }, [text]);

  function commit(): void {
    const typed = draft.trim();
    setIsInvalid(typed !== text && !onCommit(typed));
  }

  function reset(): void {
    setDraft(text);
    setIsInvalid(false);
  }

  const hasError = isInvalid || status === "error";
  const className = [
    styles.cellInput,
    isDerived ? styles.cellDerived : "",
    hasError ? styles.cellError : "",
    status === "saving" || status === "pending" ? styles.cellSaving : "",
    status === "saved" ? styles.cellSaved : "",
  ].join(" ");

  return (
    <td className={`${styles.matrixCell} ${text && !isDerived ? colors.filled : ""}`}>
      <input
        className={className}
        data-cell={`${row}:${col}`}
        inputMode="decimal"
        aria-label={label}
        aria-invalid={hasError}
        value={draft}
        onChange={(event) => setDraft(event.target.value)}
        onBlur={commit}
        onKeyDown={(event) => handleGridKey(event, { row, col, commit, reset })}
        onFocus={(event) => event.target.select()}
      />
    </td>
  );
}
