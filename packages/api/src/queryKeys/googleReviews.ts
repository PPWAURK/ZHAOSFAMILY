export const googleReviewsQueryKeys = {
  all: ["google-reviews"] as const,
  access: () => ["google-reviews", "access"] as const,
  stores: () => ["google-reviews", "stores"] as const,
  overview: (month?: string) => ["google-reviews", "overview", month ?? "latest"] as const,
  reviews: (query: object = {}) => ["google-reviews", "reviews", query] as const,
  daily: (query: object = {}) => ["google-reviews", "daily", query] as const,
  insights: (query: object = {}) => ["google-reviews", "insights", query] as const,
  snapshots: (storeId?: string) => ["google-reviews", "snapshots", storeId ?? "all"] as const,
  metrics: (month?: string) => ["google-reviews", "metrics", month ?? "latest"] as const,
  scorecards: (month?: string) => ["google-reviews", "scorecards", month ?? "latest"] as const,
  reports: (query: object = {}) => ["google-reviews", "reports", query] as const,
  report: (id: number) => ["google-reviews", "report", id] as const,
};
