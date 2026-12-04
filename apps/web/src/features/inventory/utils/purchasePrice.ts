/** The price the user typed; the other one is computed from the quantity. */
export type PriceInput = { field: "total" | "unit"; text: string };

export type ResolvedPrices = {
  total: string;
  unit: string;
  /** Invoice total HT to save; undefined when no price was entered. */
  totalValue: number | undefined;
  isValid: boolean;
};

const TOTAL_DECIMALS = 2;
const UNIT_DECIMALS = 4;
const PATTERNS: Record<PriceInput["field"], RegExp> = {
  total: /^\d+([.,]\d{1,2})?$/,
  unit: /^\d+([.,]\d{1,4})?$/,
};

function round(value: number, decimals: number): number {
  const factor = 10 ** decimals;
  return Math.round((value + Number.EPSILON) * factor) / factor;
}

export function resolvePrices(input: PriceInput, quantityText: string): ResolvedPrices {
  const text = input.text.trim();
  const isValid = text === "" || PATTERNS[input.field].test(text);
  const price = isValid && text !== "" ? Number(text.replace(",", ".")) : undefined;
  const quantity = /^[1-9]\d*$/.test(quantityText.trim()) ? Number(quantityText) : undefined;
  const canCompute = price !== undefined && quantity !== undefined;

  if (input.field === "total") {
    const unit = canCompute ? String(round(price / quantity, UNIT_DECIMALS)) : "";
    return { total: input.text, unit, totalValue: price, isValid };
  }
  const totalValue = canCompute ? round(price * quantity, TOTAL_DECIMALS) : undefined;
  const total = totalValue === undefined ? "" : String(totalValue);
  return { total, unit: input.text, totalValue, isValid };
}
