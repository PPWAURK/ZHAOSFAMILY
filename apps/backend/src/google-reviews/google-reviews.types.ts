// Google reviews (formerly the Lark Base 'ZHAO | Google Reviews Intelligence').

export const GOOGLE_REVIEW_CATEGORIES = [
  'SERVICE',
  'AMBIANCE',
  'QUALITE',
  'HYGIENE',
  'SECURITE_ALIMENTAIRE',
  'INDISPONIBLE',
] as const;
export type GoogleReviewCategory = (typeof GOOGLE_REVIEW_CATEGORIES)[number];

export type GoogleCollectionMode =
  | 'GBP_API'
  | 'PLACES_API'
  | 'SCRAPER'
  | 'MANUAL';
export type GoogleReviewHandlingStatus = 'À traiter' | 'Traité';
export type GoogleAiReportStatus = 'DRAFT' | 'REVIEW' | 'APPROVED' | 'REJECTED';
export type GoogleSnapshotStatus = 'OK' | 'MISSING' | 'NEED_REVIEW';

export type GoogleReviewsAccess = {
  /** Sees every store (reviews.view or reviews.manage). */
  allStores: boolean;
  /** Settings, AI report approval, category corrections, anomaly notes. */
  canManage: boolean;
  storeIds: string[];
};

export type GoogleUserRef = { id: number; name: string };

export type GoogleReviewStoreItem = {
  storeId: string;
  storeName: string;
  restaurantId: number | null;
  region: string | null;
  googleMapsUrl: string | null;
  gbpLocationId: string | null;
  placeId: string | null;
  collectionMode: GoogleCollectionMode;
  isActive: boolean;
  monthlyReviewTarget: number | null;
  manager: GoogleUserRef | null;
  reviewer: GoogleUserRef | null;
  lastSyncAt: string | null;
  lastSyncStatus: string | null;
};

export type GoogleReplyStatus = 'PENDING' | 'SENT' | 'FAILED';

export type GoogleReviewItem = {
  id: number;
  reviewKey: string;
  storeId: string;
  storeName: string | null;
  rating: number | null;
  reviewCreatedAt: string | null;
  createdAtApprox: boolean;
  cycleLabel: string | null;
  reviewText: string | null;
  hasReply: boolean;
  replyText: string | null;
  classification: GoogleReviewCategory[];
  aiReason: string | null;
  status: GoogleReviewHandlingStatus | null;
  managerNote: string | null;
  product: string | null;
  reviewerCategories: GoogleReviewCategory[];
  feedbackNote: string | null;
  /** Reply requested here and not yet confirmed by Google. */
  replyStatus: GoogleReplyStatus | null;
  replyRequestText: string | null;
  replyRequestedAt: string | null;
  replyError: string | null;
};

export type GoogleReviewPage = {
  items: GoogleReviewItem[];
  total: number;
  page: number;
  pageSize: number;
};

export type GoogleReviewDailyItem = {
  storeId: string;
  date: string;
  totalCount: number;
  negativeCount: number;
};

export type GoogleReviewSnapshotItem = {
  id: number;
  storeId: string;
  observedDate: string;
  reviewTotal: number | null;
  averageRating: number | null;
  source: string | null;
  capturedBy: string | null;
  evidenceUrl: string | null;
  captureStatus: GoogleSnapshotStatus | null;
};

export type GoogleMonthlyMetricItem = {
  id: number;
  storeId: string;
  storeName: string;
  month: string;
  startTotal: number | null;
  endTotal: number | null;
  netGrowth: number | null;
  newReviewsByDate: number | null;
  growthRate: number | null;
  avgRatingEnd: number | null;
  ratingDelta: number | null;
  dataQuality: string | null;
  anomalyNote: string | null;
  startSnapshotDate: string | null;
  endSnapshotDate: string | null;
};

export type GoogleScorecardItem = {
  id: number;
  storeId: string;
  storeName: string;
  month: string;
  cycleLabel: string | null;
  reviewTarget: number | null;
  newReviews: number | null;
  negativeCount: number | null;
  completionRate: number | null;
  negativeRate: number | null;
  reviewPenalty: number | null;
  targetBonus: number | null;
  googleScore: number | null;
  caseCount: number | null;
  /** MIN(3, case_count × 0.5), minus 1 when case_count < 2. */
  caseScore: number;
  totalScore: number;
  scoreNote: string | null;
};

export type GoogleCategoryTally = {
  storeId: string;
  total: number;
  byCategory: Record<GoogleReviewCategory, number>;
};

export type GoogleReviewsOverview = {
  month: string;
  months: string[];
  scorecards: GoogleScorecardItem[];
  metrics: GoogleMonthlyMetricItem[];
  categories: GoogleCategoryTally[];
};

export type GoogleAiReportSummary = {
  id: number;
  reportKey: string;
  storeId: string;
  storeName: string | null;
  month: string;
  cycleLabel: string | null;
  confidence: string | null;
  status: GoogleAiReportStatus;
  reviewedBy: GoogleUserRef | null;
  reviewedAt: string | null;
  updatedAt: string;
};

export type GoogleAiReportDetail = GoogleAiReportSummary & {
  recap: string | null;
  negativeReviews: string | null;
  summary: string | null;
  positiveTopics: string | null;
  negativeTopics: string | null;
  verifiedFacts: string | null;
  hypotheses: string | null;
  evidenceRefs: string | null;
  recommendations: string | null;
};

export type GoogleReviewsViewer = {
  id: number;
  restaurantId: number;
  permissions: string[];
};

export type GoogleRatingDistribution = {
  storeId: string;
  /** Review counts for 1…5 stars (index 0 = 1 star). */
  counts: number[];
};

export type GoogleStoreHandling = {
  storeId: string;
  /** Reviews rated 3 stars or less. */
  negatives: number;
  handled: number;
  replied: number;
};

export type GoogleRatingMonth = {
  month: string;
  storeId: string;
  /** Review counts for 1…5 stars (index 0 = 1 star) in that Paris month. */
  counts: number[];
};

export type GoogleCategoryMonth = {
  month: string;
  storeId: string;
  /** Negative reviews per category in that month. */
  byCategory: Record<GoogleReviewCategory, number>;
};

export type GoogleReviewsInsights = {
  from: string;
  to: string;
  ratingDistribution: GoogleRatingDistribution[];
  ratingByMonth: GoogleRatingMonth[];
  handling: GoogleStoreHandling[];
  categoryByMonth: GoogleCategoryMonth[];
  /** 7 rows (Monday…Sunday) × 24 hours of review counts, Paris time. */
  weekdayHour: number[][];
};
