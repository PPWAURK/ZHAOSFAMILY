"use client";

import { useEffect, useState, type KeyboardEvent } from "react";

import type { CellStatus } from "@/features/inventory/hooks/useCellAutosave";
import type { WithdrawalCell } from "@/features/inventory/types/bureau";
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

const MOVES: Record<string, [number, number]> = {
  ArrowUp: [-1, 0],
  ArrowDown: [1, 0],
  ArrowLeft: [0, -1],
  ArrowRight: [0, 1],
  Enter: [1, 0],
};

function focusCell(row: number, col: number): void {
  const target = document.querySelector<HTMLInputElement>(`[data-cell="${row}:${col}"]`);
  target?.focus();
  target?.select();
}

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

  function handleKeyDown(event: KeyboardEvent<HTMLInputElement>): void {
    const move = MOVES[event.key];
    if (event.key === "Escape") {
      setDraft(displayValue(total));
      setIsInvalid(false);
      return;
    }
    if (!move) return;
    const input = event.currentTarget;
    const atStart = input.selectionStart === 0 && input.selectionEnd === 0;
    const atEnd = input.selectionStart === input.value.length;
    if (event.key === "ArrowLeft" && !atStart) return;
    if (event.key === "ArrowRight" && !atEnd) return;
    event.preventDefault();
    commit();
    focusCell(row + move[0], col + move[1]);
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
        onKeyDown={handleKeyDown}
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
