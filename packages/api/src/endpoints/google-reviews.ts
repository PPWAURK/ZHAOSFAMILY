import type {
  CreateGoogleSnapshotRequest,
  GoogleAiReportDetail,
  GoogleAiReportSummary,
  GoogleMonthlyMetricItem,
  GoogleReviewDailyItem,
  GoogleReviewItem,
  GoogleReviewPage,
  GoogleReviewSnapshotItem,
  GoogleReviewStoreItem,
  GoogleReviewsAccess,
  GoogleInsightsQuery,
  GoogleReviewsInsights,
  GoogleReviewsOverview,
  GoogleScorecardItem,
  ListGoogleAiReportsQuery,
  ListGoogleDailyQuery,
  ListGoogleReviewsQuery,
  ReviewGoogleAiReportRequest,
  UpdateGoogleMetricRequest,
  ReplyToGoogleReviewRequest,
  UpdateGoogleReviewRequest,
  UpdateGoogleReviewStoreRequest,
  UpdateGoogleScorecardRequest,
} from "@zhao/types";
import type { ApiClient } from "../client";

const BASE = "/google-reviews";

export type GoogleReviewsApi = {
  getAccess: () => Promise<GoogleReviewsAccess>;
  listStores: () => Promise<GoogleReviewStoreItem[]>;
  updateStore: (
    storeId: string,
    input: UpdateGoogleReviewStoreRequest,
  ) => Promise<GoogleReviewStoreItem>;
  getOverview: (month?: string) => Promise<GoogleReviewsOverview>;
  listReviews: (query?: ListGoogleReviewsQuery) => Promise<GoogleReviewPage>;
  updateReview: (id: number, input: UpdateGoogleReviewRequest) => Promise<GoogleReviewItem>;
  replyToReview: (id: number, input: ReplyToGoogleReviewRequest) => Promise<GoogleReviewItem>;
  cancelReviewReply: (id: number) => Promise<GoogleReviewItem>;
  listDaily: (query?: ListGoogleDailyQuery) => Promise<GoogleReviewDailyItem[]>;
  getInsights: (query?: GoogleInsightsQuery) => Promise<GoogleReviewsInsights>;
  listSnapshots: (storeId?: string) => Promise<GoogleReviewSnapshotItem[]>;
  createSnapshot: (input: CreateGoogleSnapshotRequest) => Promise<GoogleReviewSnapshotItem>;
  listMetrics: (month?: string) => Promise<GoogleMonthlyMetricItem[]>;
  updateMetric: (id: number, input: UpdateGoogleMetricRequest) => Promise<GoogleMonthlyMetricItem>;
  listScorecards: (month?: string) => Promise<GoogleScorecardItem[]>;
  updateScorecard: (
    id: number,
    input: UpdateGoogleScorecardRequest,
  ) => Promise<GoogleScorecardItem>;
  listReports: (query?: ListGoogleAiReportsQuery) => Promise<GoogleAiReportSummary[]>;
  getReport: (id: number) => Promise<GoogleAiReportDetail>;
  reviewReport: (id: number, input: ReviewGoogleAiReportRequest) => Promise<GoogleAiReportDetail>;
};

function withQuery(path: string, query?: Record<string, string | number | undefined>): string {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query ?? {})) {
    if (value !== undefined && value !== "") params.set(key, String(value));
  }
  const search = params.toString();
  return search ? `${path}?${search}` : path;
}

export function createGoogleReviewsApi(apiClient: ApiClient): GoogleReviewsApi {
  return {
    getAccess: () => apiClient.get<GoogleReviewsAccess>(`${BASE}/access`),
    listStores: () => apiClient.get<GoogleReviewStoreItem[]>(`${BASE}/stores`),
    updateStore: (storeId, input) =>
      apiClient.patch<GoogleReviewStoreItem>(
        `${BASE}/stores/${encodeURIComponent(storeId)}`,
        input,
      ),
    getOverview: (month) =>
      apiClient.get<GoogleReviewsOverview>(withQuery(`${BASE}/overview`, { month })),
    listReviews: (query) => apiClient.get<GoogleReviewPage>(withQuery(`${BASE}/reviews`, query)),
    updateReview: (id, input) => apiClient.patch<GoogleReviewItem>(`${BASE}/reviews/${id}`, input),
    replyToReview: (id, input) =>
      apiClient.post<GoogleReviewItem>(`${BASE}/reviews/${id}/reply`, input),
    cancelReviewReply: (id) => apiClient.delete<GoogleReviewItem>(`${BASE}/reviews/${id}/reply`),
    listDaily: (query) => apiClient.get<GoogleReviewDailyItem[]>(withQuery(`${BASE}/daily`, query)),
    getInsights: (query) =>
      apiClient.get<GoogleReviewsInsights>(withQuery(`${BASE}/insights`, query)),
    listSnapshots: (storeId) =>
      apiClient.get<GoogleReviewSnapshotItem[]>(withQuery(`${BASE}/snapshots`, { storeId })),
    createSnapshot: (input) => apiClient.post<GoogleReviewSnapshotItem>(`${BASE}/snapshots`, input),
    listMetrics: (month) =>
      apiClient.get<GoogleMonthlyMetricItem[]>(withQuery(`${BASE}/metrics`, { month })),
    updateMetric: (id, input) =>
      apiClient.patch<GoogleMonthlyMetricItem>(`${BASE}/metrics/${id}`, input),
    listScorecards: (month) =>
      apiClient.get<GoogleScorecardItem[]>(withQuery(`${BASE}/scorecards`, { month })),
    updateScorecard: (id, input) =>
      apiClient.patch<GoogleScorecardItem>(`${BASE}/scorecards/${id}`, input),
    listReports: (query) =>
      apiClient.get<GoogleAiReportSummary[]>(withQuery(`${BASE}/reports`, query)),
    getReport: (id) => apiClient.get<GoogleAiReportDetail>(`${BASE}/reports/${id}`),
    reviewReport: (id, input) =>
      apiClient.patch<GoogleAiReportDetail>(`${BASE}/reports/${id}/status`, input),
  };
}
