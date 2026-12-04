const DECIMAL = /^\d+([.,]\d+)?$/;

/** Typed amount with at most `decimals` decimals; null when unreadable. */
export function parseAmount(text: string, decimals: number): number | null {
  const value = text.trim();
  if (!DECIMAL.test(value)) return null;
  if ((value.split(/[.,]/)[1]?.length ?? 0) > decimals) return null;
  return Number(value.replace(",", "."));
}
