import type { ReviewsLang } from "../constants/reviews-copy";

const MONDAY = Date.UTC(2026, 10, 2, 12);
const DAY_MS = 86_400_000;

/** Monday-first short weekday names, e.g. "周一" / "lun.". */
export function weekdayLabels(lang: ReviewsLang): string[] {
  const locale = lang === "zh" ? "zh-CN" : "fr-FR";
  const formatter = new Intl.DateTimeFormat(locale, { weekday: "short", timeZone: "UTC" });
  return Array.from({ length: 7 }, (_, index) =>
    formatter.format(new Date(MONDAY + index * DAY_MS)),
  );
}

/** "2026-11" → "11" for dense axes, or "26/11" when the year changes. */
export function monthTick(month: string, previous?: string): string {
  const [year, mm] = month.split("-");
  return previous && previous.slice(0, 4) === year ? mm : `${year.slice(2)}/${mm}`;
}

export function storeNumber(storeId: string): string {
  return storeId.replace(/^ZHAO-/, "");
}

/** Red intensity ramp: 0 → transparent, 1 → solid brand red at 55 % alpha. */
export function redRamp(intensity: number): string {
  const alpha = Math.min(1, Math.max(0, intensity)) * 0.55;
  return `rgba(193, 22, 22, ${alpha.toFixed(3)})`;
}

export function inkRamp(intensity: number): string {
  const alpha = Math.min(1, Math.max(0, intensity)) * 0.5;
  return `rgba(10, 10, 10, ${alpha.toFixed(3)})`;
}

export function toneTint(rate: number): string {
  if (rate >= 1) return "rgba(47, 138, 78, 0.28)";
  if (rate >= 0.6) return "rgba(217, 162, 43, 0.3)";
  return "rgba(193, 22, 22, 0.24)";
}
