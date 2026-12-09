"use client";

import { useConfirm } from "@/shared/components/confirm/ConfirmProvider";

export type ConfirmOptions = { message: string; confirmLabel?: string; cancelLabel?: string };

/** Typed view over the untyped JS ConfirmProvider. */
export function useReviewsConfirm(): (options: ConfirmOptions) => Promise<boolean> {
  return useConfirm() as (options: ConfirmOptions) => Promise<boolean>;
}
