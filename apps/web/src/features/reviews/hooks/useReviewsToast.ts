"use client";

import { useToast } from "@/shared/components/toast/ToastProvider";

export type ReviewsToast = {
  success: (message: string) => void;
  error: (message: string) => void;
};

/** Typed view over the untyped JS ToastProvider. */
export function useReviewsToast(): ReviewsToast {
  return useToast() as ReviewsToast;
}
