import { COMPLETION_GREEN_MIN, COMPLETION_YELLOW_MIN } from "../constants/reviews-constants";

const EMPTY = "—";

export type CompletionTone = "green" | "yellow" | "red" | "none";

export function formatNumber(value: number | null | undefined, digits = 0): string {
  if (value === null || value === undefined || Number.isNaN(value)) return EMPTY;
  return value.toFixed(digits);
}

export function formatSigned(value: number | null | undefined, digits = 0): string {
  if (value === null || value === undefined || Number.isNaN(value)) return EMPTY;
  const text = value.toFixed(digits);
  return value > 0 ? `+${text}` : text;
}

/** Rates from the API are fractions (1 = 100 %). */
export function formatPercent(rate: number | null | undefined, digits = 0): string {
  if (rate === null || rate === undefined || Number.isNaN(rate)) return EMPTY;
  return `${(rate * 100).toFixed(digits)}%`;
}

export function formatText(value: string | null | undefined): string {
  return value && value.trim() ? value : EMPTY;
}

export function resolveCompletionTone(rate: number | null | undefined): CompletionTone {
  if (rate === null || rate === undefined || Number.isNaN(rate)) return "none";
  const percent = rate * 100;
  if (percent >= COMPLETION_GREEN_MIN) return "green";
  if (percent >= COMPLETION_YELLOW_MIN) return "yellow";
  return "red";
}

export function formatDateTime(value: string | null | undefined): string {
  if (!value) return EMPTY;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleString("fr-FR", { timeZone: "Europe/Paris" });
}

export function formatDate(value: string | null | undefined): string {
  if (!value) return EMPTY;
  return value.length >= 10 ? value.slice(0, 10) : value;
}

/** Pretty-prints JSON strings; returns the original text when it is not valid JSON. */
export function prettyJsonOrText(value: string | null | undefined): string {
  if (!value || !value.trim()) return EMPTY;
  const trimmed = value.trim();
  const looksLikeJson = trimmed.startsWith("{") || trimmed.startsWith("[");
  if (!looksLikeJson) return value;
  try {
    return JSON.stringify(JSON.parse(trimmed), null, 2);
  } catch {
    return value;
  }
}

export function toIsoDate(date: Date): string {
  return date.toISOString().slice(0, 10);
}

export function daysAgoIso(days: number): string {
  const date = new Date();
  date.setUTCDate(date.getUTCDate() - days);
  return toIsoDate(date);
}

export function parseOptionalInt(value: string): number | null | undefined {
  const trimmed = value.trim();
  if (!trimmed) return null;
  const parsed = Number(trimmed);
  if (!Number.isInteger(parsed) || parsed < 0) return undefined;
  return parsed;
}

export function errorMessage(error: unknown, fallback: string): string {
  return error instanceof Error && error.message ? error.message : fallback;
}

const BRAND_PREFIX = /^(la taverne de zhao|zhao)\s*[-–·]\s*/i;

/** "La Taverne de Zhao - Canal Saint-Martin" → "Canal Saint-Martin". */
export function shortStoreName(name: string): string {
  return name.replace(BRAND_PREFIX, "").trim() || name;
}
