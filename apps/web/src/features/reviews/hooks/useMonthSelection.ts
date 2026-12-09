"use client";

import { useState } from "react";

import { useQuery } from "@tanstack/react-query";
import { googleReviewsQueryKeys } from "@zhao/api";
import type { GoogleReviewsOverview } from "@zhao/types";

import { googleReviewsApi } from "../services/reviewsApi";

type MonthSelection = {
  overview: GoogleReviewsOverview | undefined;
  months: string[];
  month: string | undefined;
  setMonth: (month: string) => void;
  isLoading: boolean;
  error: unknown;
};

/** Month list comes from the overview endpoint; `month` is undefined until chosen/known. */
export function useMonthSelection(): MonthSelection {
  const [chosen, setChosen] = useState<string | undefined>(undefined);
  const overview = useQuery({
    queryKey: googleReviewsQueryKeys.overview(chosen),
    queryFn: () => googleReviewsApi.getOverview(chosen),
  });

  return {
    overview: overview.data,
    months: overview.data?.months ?? [],
    month: chosen ?? overview.data?.month,
    setMonth: setChosen,
    isLoading: overview.isLoading,
    error: overview.error,
  };
}
