"use client";

import { useEffect, useState } from "react";

import type { CellStatus } from "@/features/inventory/hooks/useCellAutosave";
import type { WithdrawalCell } from "@/features/inventory/types/bureau";
import { handleGridKey } from "@/features/inventory/utils/gridKeys";
import { cellTotal, parseCellInput } from "@/features/inventory/utils/withdrawalMatrix";
import colors from "@/features/inventory/inventory-colors.module.css";
import styles from "@/features/inventory/inventory-tabs.module.css";

type Props = {
  cell: WithdrawalCell | undefined;
  row: number;
  col: number;
  status: CellStatus | undefined;
  platformTag: string;
  breakdown: (platform: number, manual: number, extra: number) => string;
  label: string;
  onCommit: (total: number) => void;
};

function displayValue(total: number): string {
  return total === 0 ? "" : String(total);
}

/** One editable grid cell: the user types the cell total, like in Excel. */
export default function MatrixCell({
  cell,
  row,
  col,
  status,
  platformTag,
  breakdown,
  label,
  onCommit,
}: Props) {
  const total = cellTotal(cell);
  const [draft, setDraft] = useState(displayValue(total));
  const [isInvalid, setIsInvalid] = useState(false);
  const platform = cell?.platform ?? 0;
  const manual = cell?.manual ?? 0;

  useEffect(() => {
    setDraft(displayValue(total));
  }, [total]);

  function commit(): void {
    const value = parseCellInput(draft);
    if (value === null) {
      setIsInvalid(true);
      return;
    }
    setIsInvalid(false);
    if (value !== total) onCommit(value);
  }

  function reset(): void {
    setDraft(displayValue(total));
    setIsInvalid(false);
  }

  const className = [
    styles.cellInput,
    isInvalid || status === "error" ? styles.cellError : "",
    status === "saving" || status === "pending" ? styles.cellSaving : "",
    status === "saved" ? styles.cellSaved : "",
  ].join(" ");

  const tint = platform > 0 ? colors.platform : total !== 0 ? colors.filled : "";

  return (
    <td
      className={`${styles.matrixCell} ${tint}`}
      title={breakdown(platform, manual, cell?.extra ?? 0)}
    >
      <input
        className={className}
        data-cell={`${row}:${col}`}
        inputMode="numeric"
        aria-label={label}
        aria-invalid={isInvalid || status === "error"}
        value={draft}
        onChange={(event) => setDraft(event.target.value)}
        onBlur={commit}
        onKeyDown={(event) => handleGridKey(event, { row, col, commit, reset })}
        onFocus={(event) => event.target.select()}
      />
      {platform > 0 ? (
        <span className={styles.platformBadge} aria-hidden="true">
          {platformTag} {platform}
        </span>
      ) : null}
    </td>
  );
}
