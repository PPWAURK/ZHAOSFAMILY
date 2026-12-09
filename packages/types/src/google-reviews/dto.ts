import type {
  GoogleAiReportStatus,
  GoogleCollectionMode,
  GoogleReviewCategory,
  GoogleReviewHandlingStatus,
} from "./models";

export type UpdateGoogleReviewStoreRequest = {
  storeName?: string;
  restaurantId?: number | null;
  region?: string | null;
  googleMapsUrl?: string | null;
  gbpLocationId?: string | null;
  placeId?: string | null;
  collectionMode?: GoogleCollectionMode;
  isActive?: boolean;
  monthlyReviewTarget?: number | null;
  managerUserId?: number | null;
  reviewerUserId?: number | null;
};

export type ListGoogleReviewsQuery = {
  storeId?: string;
  /** YYYY-MM-DD, inclusive, Paris time. */
  from?: string;
  /** YYYY-MM-DD, inclusive, Paris time. */
  to?: string;
  /** Default 3: negative reviews only. 5 lists every review. */
  maxRating?: number;
  status?: GoogleReviewHandlingStatus | "NONE";
  category?: GoogleReviewCategory;
  search?: string;
  page?: number;
  pageSize?: number;
};

export type UpdateGoogleReviewRequest = {
  status?: GoogleReviewHandlingStatus | null;
  managerNote?: string | null;
  product?: string | null;
  /** Head-office correction of the AI categories; writes back to classification. */
  reviewerCategories?: GoogleReviewCategory[];
  feedbackNote?: string | null;
};

export type ReplyToGoogleReviewRequest = {
  /** Public reply text, 1-4096 characters. */
  text: string;
};

/** Same filters as the review list; the insights charts follow them. */
export type GoogleInsightsQuery = Omit<ListGoogleReviewsQuery, "page" | "pageSize">;

export type ListGoogleDailyQuery = { storeId?: string; from?: string; to?: string };

export type CreateGoogleSnapshotRequest = {
  storeId: string;
  observedDate: string;
  reviewTotal: number;
  averageRating?: number | null;
  evidenceUrl?: string | null;
};

export type UpdateGoogleMetricRequest = { anomalyNote: string | null };

export type UpdateGoogleScorecardRequest = {
  caseCount?: number | null;
  scoreNote?: string | null;
};

export type ListGoogleAiReportsQuery = {
  month?: string;
  storeId?: string;
  status?: GoogleAiReportStatus;
};

export type ReviewGoogleAiReportRequest = { status: GoogleAiReportStatus };
