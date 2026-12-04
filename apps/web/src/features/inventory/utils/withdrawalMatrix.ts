import type { WithdrawalCell } from "@/features/inventory/types/bureau";
import { getParisMonth } from "@/features/inventory/utils/inventoryRecords";

export function cellKey(productId: string, restaurantId: number, month: string): string {
  return `${productId}:${restaurantId}:${month}`;
}

export function cellTotal(cell: WithdrawalCell | undefined): number {
  return cell ? cell.platform + cell.manual + cell.extra : 0;
}

export function indexCells(cells: readonly WithdrawalCell[]): Map<string, WithdrawalCell> {
  return new Map(cells.map((c) => [cellKey(c.productId, c.restaurantId, c.month), c]));
}

/** Replaces saved cells in the index without touching the others. */
export function mergeCells(
  index: ReadonlyMap<string, WithdrawalCell>,
  saved: readonly WithdrawalCell[],
): Map<string, WithdrawalCell> {
  const next = new Map(index);
  for (const cell of saved) next.set(cellKey(cell.productId, cell.restaurantId, cell.month), cell);
  return next;
}

/** Months of the year up to the current Paris month (no future months). */
export function monthsUntil(year: number, currentMonth: string): string[] {
  return Array.from({ length: 12 }, (_, i) => `${year}-${String(i + 1).padStart(2, "0")}`).filter(
    (month) => month <= currentMonth,
  );
}

/** Sum of cell totals matching a predicate (row, column or grand total). */
export function sumCells(
  index: ReadonlyMap<string, WithdrawalCell>,
  predicate: (cell: WithdrawalCell) => boolean,
): number {
  let total = 0;
  for (const cell of index.values()) if (predicate(cell)) total += cellTotal(cell);
  return total;
}

/** Product × store totals over the whole year. */
export function annualTotals(cells: readonly WithdrawalCell[]): Map<string, number> {
  const totals = new Map<string, number>();
  for (const cell of cells) {
    const key = `${cell.productId}:${cell.restaurantId}`;
    totals.set(key, (totals.get(key) ?? 0) + cellTotal(cell));
  }
  return totals;
}

/** Parses a typed cell value: "" = 0; anything else must be a whole number ≥ 0. */
export function parseCellInput(raw: string): number | null {
  const trimmed = raw.trim();
  if (trimmed === "") return 0;
  if (!/^\d+$/.test(trimmed)) return null;
  return Number(trimmed);
}

/** Month opened by default: the current one, or December of a past year. */
export function defaultMonth(year: number): string {
  const current = getParisMonth();
  return current.startsWith(String(year)) ? current : `${year}-12`;
}
