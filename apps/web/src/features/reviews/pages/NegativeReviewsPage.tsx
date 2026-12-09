"use client";

import { useMemo, useState } from "react";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { googleReviewsQueryKeys } from "@zhao/api";
import type {
  GoogleReviewItem,
  GoogleReviewPage,
  ListGoogleReviewsQuery,
  UpdateGoogleReviewRequest,
} from "@zhao/types";

import { useReviewsToast } from "../hooks/useReviewsToast";

import NegativeSummary from "../components/NegativeSummary";
import Pagination from "../components/Pagination";
import QueryState from "../components/QueryState";
import ReviewCard from "../components/ReviewCard";
import ReviewFilters, { type ReviewFilterValues } from "../components/ReviewFilters";
import ReviewsFrame from "../components/ReviewsFrame";
import SectionHeading from "../components/SectionHeading";
import { DEFAULT_MAX_RATING, REVIEWS_PAGE_SIZE } from "../constants/reviews-constants";
import { useReviews } from "../hooks/ReviewsContext";
import { googleReviewsApi } from "../services/reviewsApi";
import styles from "../reviews.module.css";
import { errorMessage } from "../utils/format";

const INITIAL_FILTERS: ReviewFilterValues = {
  storeId: "",
  from: "",
  to: "",
  maxRating: DEFAULT_MAX_RATING,
  status: "",
  category: "",
  search: "",
};

function buildQuery(filters: ReviewFilterValues, page: number): ListGoogleReviewsQuery {
  return {
    storeId: filters.storeId || undefined,
    from: filters.from || undefined,
    to: filters.to || undefined,
    maxRating: filters.maxRating,
    status: filters.status || undefined,
    category: filters.category || undefined,
    search: filters.search.trim() || undefined,
    page,
    pageSize: REVIEWS_PAGE_SIZE,
  };
}

function NegativeContent() {
  const { t, stores } = useReviews();
  const toast = useReviewsToast();
  const queryClient = useQueryClient();
  const [initial] = useState<ReviewFilterValues>(() => {
    const requested =
      typeof window === "undefined"
        ? null
        : new URLSearchParams(window.location.search).get("store");
    return stores.some((store) => store.storeId === requested)
      ? { ...INITIAL_FILTERS, storeId: requested ?? "" }
      : INITIAL_FILTERS;
  });
  const [draft, setDraft] = useState<ReviewFilterValues>(initial);
  const [applied, setApplied] = useState<ReviewFilterValues>(initial);
  const [page, setPage] = useState(1);

  const params = useMemo(() => buildQuery(applied, page), [applied, page]);
  const listKey = googleReviewsQueryKeys.reviews(params);
  const query = useQuery({
    queryKey: listKey,
    queryFn: () => googleReviewsApi.listReviews(params),
  });

  const save = useMutation({
    mutationFn: ({ id, input }: { id: number; input: UpdateGoogleReviewRequest }) =>
      googleReviewsApi.updateReview(id, input),
    onSuccess: (updated) => {
      queryClient.setQueryData<GoogleReviewPage>(listKey, (current) =>
        current
          ? {
              ...current,
              items: current.items.map((item) => (item.id === updated.id ? updated : item)),
            }
          : current,
      );
      toast.success(t.common.saved);
    },
    onError: (error) => toast.error(errorMessage(error, t.common.saveError)),
  });

  function replaceItem(updated: GoogleReviewItem): void {
    queryClient.setQueryData<GoogleReviewPage>(listKey, (current) =>
      current
        ? {
            ...current,
            items: current.items.map((item) => (item.id === updated.id ? updated : item)),
          }
        : current,
    );
  }

  const reply = useMutation({
    mutationFn: ({ id, text }: { id: number; text: string }) =>
      googleReviewsApi.replyToReview(id, { text }),
    onSuccess: (updated) => {
      replaceItem(updated);
      toast.success(t.negative.replyQueued);
    },
    onError: (error) => toast.error(errorMessage(error, t.common.saveError)),
  });

  const cancelReply = useMutation({
    mutationFn: (id: number) => googleReviewsApi.cancelReviewReply(id),
    onSuccess: (updated) => {
      replaceItem(updated);
      toast.success(t.negative.replyCancelled);
    },
    onError: (error) => toast.error(errorMessage(error, t.common.saveError)),
  });

  function handleApply(): void {
    setApplied(draft);
    setPage(1);
  }

  // Selecting a filter takes effect at once; free text waits for the search button.
  function handleChange(values: ReviewFilterValues): void {
    setDraft(values);
    setApplied({ ...values, search: applied.search });
    setPage(1);
  }

  const items = query.data?.items ?? [];

  return (
    <>
      <NegativeSummary filters={applied} />
      <SectionHeading index="L" title={t.tabs.negative} />
      <ReviewFilters values={draft} onChange={handleChange} onApply={handleApply} />
      <QueryState isLoading={query.isLoading} isError={query.isError} isEmpty={items.length === 0}>
        <div className={styles.cardList}>
          {items.map((item) => (
            <ReviewCard
              key={`${item.id}-${item.status}-${item.classification.join()}-${item.reviewerCategories.join()}-${item.replyStatus}`}
              item={item}
              saving={save.isPending && save.variables?.id === item.id}
              onSave={(input) => save.mutate({ id: item.id, input })}
              replyBusy={
                (reply.isPending && reply.variables?.id === item.id) ||
                (cancelReply.isPending && cancelReply.variables === item.id)
              }
              onReply={(text) => reply.mutate({ id: item.id, text })}
              onCancelReply={() => cancelReply.mutate(item.id)}
            />
          ))}
        </div>
        <Pagination
          page={query.data?.page ?? page}
          pageSize={query.data?.pageSize ?? REVIEWS_PAGE_SIZE}
          total={query.data?.total ?? 0}
          onChange={setPage}
        />
      </QueryState>
    </>
  );
}

export default function NegativeReviewsPage() {
  return (
    <ReviewsFrame tab="negative">
      <NegativeContent />
    </ReviewsFrame>
  );
}
