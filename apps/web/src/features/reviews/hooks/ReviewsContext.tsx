"use client";

import { createContext, useContext } from "react";

import type { GoogleReviewStoreItem, GoogleReviewsAccess } from "@zhao/types";

import type { ReviewsCopy, ReviewsLang } from "../constants/reviews-copy";

export type ReviewsContextValue = {
  lang: ReviewsLang;
  t: ReviewsCopy;
  access: GoogleReviewsAccess;
  stores: GoogleReviewStoreItem[];
  storeName: (storeId: string) => string;
};

export const ReviewsContext = createContext<ReviewsContextValue | null>(null);

export function useReviews(): ReviewsContextValue {
  const value = useContext(ReviewsContext);
  if (!value) {
    throw new Error("useReviews must be used within ReviewsFrame");
  }
  return value;
}
