"use client";

import { usePreferredLanguage } from "@/shared/hooks/usePreferredLanguage";

export type DashboardLang = "zh" | "en" | "fr";

/** Typed view over the untyped JS usePreferredLanguage hook. */
export function usePreferredLang(): [DashboardLang, (lang: DashboardLang) => void] {
  return usePreferredLanguage() as unknown as [DashboardLang, (lang: DashboardLang) => void];
}
