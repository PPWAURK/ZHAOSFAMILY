import type { GoogleAiReportStatus, GoogleCollectionMode, GoogleReviewCategory } from "@zhao/types";

// GOOGLE_REVIEW_CATEGORIES is type-only in @zhao/types, so the runtime list lives here.
export const REVIEW_CATEGORIES: readonly GoogleReviewCategory[] = [
  "SERVICE",
  "AMBIANCE",
  "QUALITE",
  "HYGIENE",
  "SECURITE_ALIMENTAIRE",
  "INDISPONIBLE",
];

export const MAX_REVIEWER_CATEGORIES = 3;
export const DEFAULT_MAX_RATING = 3;
export const REVIEWS_PAGE_SIZE = 20;
export const DAILY_TREND_DAYS = 90;

export const COLLECTION_MODES: readonly GoogleCollectionMode[] = [
  "GBP_API",
  "PLACES_API",
  "SCRAPER",
  "MANUAL",
];

export const REPORT_STATUSES: readonly GoogleAiReportStatus[] = [
  "DRAFT",
  "REVIEW",
  "APPROVED",
  "REJECTED",
];

export const HANDLING_TODO = "À traiter";
export const HANDLING_DONE = "Traité";

// Completion colour thresholds, in percent.
export const COMPLETION_GREEN_MIN = 100;
export const COMPLETION_YELLOW_MIN = 60;

export type ReviewsTabId =
  | "overview"
  | "negative"
  | "scorecard"
  | "metrics"
  | "reports"
  | "store"
  | "settings";

export const REVIEWS_TABS: readonly { id: ReviewsTabId; href: string; manageOnly: boolean }[] = [
  { id: "overview", href: "/dashboard/reviews/", manageOnly: false },
  { id: "negative", href: "/dashboard/reviews/negative/", manageOnly: false },
  { id: "scorecard", href: "/dashboard/reviews/scorecard/", manageOnly: false },
  { id: "metrics", href: "/dashboard/reviews/metrics/", manageOnly: false },
  { id: "reports", href: "/dashboard/reviews/reports/", manageOnly: false },
  { id: "store", href: "/dashboard/reviews/store/", manageOnly: false },
  { id: "settings", href: "/dashboard/reviews/settings/", manageOnly: true },
];
