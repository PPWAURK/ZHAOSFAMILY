"use client";

import { useQuery } from "@tanstack/react-query";
import { googleReviewsQueryKeys } from "@zhao/api";
import type {
  GoogleMonthlyMetricItem,
  GoogleReviewSnapshotItem,
  GoogleReviewsInsights,
  GoogleReviewsOverview,
  GoogleScorecardItem,
} from "@zhao/types";

import { googleReviewsApi } from "../services/reviewsApi";

export type OverviewData = {
  overview: GoogleReviewsOverview;
  metrics: GoogleMonthlyMetricItem[];
  scorecards: GoogleScorecardItem[];
  snapshots: GoogleReviewSnapshotItem[];
  insights: GoogleReviewsInsights | undefined;
};

type OverviewState = {
  data: OverviewData | undefined;
  isLoading: boolean;
  error: unknown;
};

/** Everything the dashboard charts need, for the chosen month. */
export function useOverviewData(month: string | undefined): OverviewState {
  const overview = useQuery({
    queryKey: googleReviewsQueryKeys.overview(month),
    queryFn: () => googleReviewsApi.getOverview(month),
  });
  const metrics = useQuery({
    queryKey: googleReviewsQueryKeys.metrics(),
    queryFn: () => googleReviewsApi.listMetrics(),
  });
  const scorecards = useQuery({
    queryKey: googleReviewsQueryKeys.scorecards(),
    queryFn: () => googleReviewsApi.listScorecards(),
  });
  const snapshots = useQuery({
    queryKey: googleReviewsQueryKeys.snapshots(),
    queryFn: () => googleReviewsApi.listSnapshots(),
  });
  const insights = useQuery({
    queryKey: googleReviewsQueryKeys.insights(),
    queryFn: () => googleReviewsApi.getInsights(),
  });

  const error = overview.error ?? metrics.error ?? scorecards.error ?? snapshots.error;
  const isLoading =
    overview.isLoading || metrics.isLoading || scorecards.isLoading || snapshots.isLoading;
  const overviewData = overview.data;
  const metricsData = metrics.data;
  const scorecardsData = scorecards.data;
  const snapshotsData = snapshots.data;

  if (!overviewData || !metricsData || !scorecardsData || !snapshotsData) {
    return { isLoading, error, data: undefined };
  }
  return {
    isLoading,
    error,
    data: {
      overview: overviewData,
      metrics: metricsData,
      scorecards: scorecardsData,
      snapshots: snapshotsData,
      insights: insights.data,
    },
  };
}
