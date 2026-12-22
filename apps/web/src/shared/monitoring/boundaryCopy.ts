export interface BoundaryCopy {
  readonly title: string;
  readonly body: string;
  readonly retry: string;
}

/** Error page copy. The raw error message is never shown to users. */
export const BOUNDARY_COPY = {
  zh: {
    title: "页面出错了",
    body: "问题已记录。请重试,或稍后再来。",
    retry: "重试",
  },
  en: {
    title: "Something went wrong",
    body: "The problem has been reported. Please try again or come back later.",
    retry: "Try again",
  },
  fr: {
    title: "Une erreur est survenue",
    body: "Le problème a été signalé. Réessayez ou revenez plus tard.",
    retry: "Réessayer",
  },
} as const;

export type BoundaryLanguage = keyof typeof BOUNDARY_COPY;

const DEFAULT_BOUNDARY_LANGUAGE: BoundaryLanguage = "zh";

/** Accepts any stored value and falls back to Chinese for unknown ones. */
export function resolveBoundaryLanguage(language: unknown): BoundaryLanguage {
  return typeof language === "string" && Object.hasOwn(BOUNDARY_COPY, language)
    ? (language as BoundaryLanguage)
    : DEFAULT_BOUNDARY_LANGUAGE;
}

export function getBoundaryCopy(language: unknown): BoundaryCopy {
  return BOUNDARY_COPY[resolveBoundaryLanguage(language)];
}
