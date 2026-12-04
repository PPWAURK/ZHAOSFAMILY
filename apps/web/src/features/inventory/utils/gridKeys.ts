import type { KeyboardEvent } from "react";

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

type Actions = { row: number; col: number; commit: () => void; reset: () => void };

/** Excel-like keys of an editable grid cell: arrows and Enter move, Escape resets. */
export function handleGridKey(
  event: KeyboardEvent<HTMLInputElement>,
  { row, col, commit, reset }: Actions,
): void {
  if (event.key === "Escape") {
    reset();
    return;
  }
  const move = MOVES[event.key];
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
