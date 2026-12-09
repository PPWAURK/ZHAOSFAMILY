"use client";

import { useState } from "react";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { googleReviewsQueryKeys } from "@zhao/api";
import type { CreateGoogleSnapshotRequest } from "@zhao/types";

import { useReviewsToast } from "../hooks/useReviewsToast";

import QueryState from "../components/QueryState";
import ReviewsFrame from "../components/ReviewsFrame";
import SnapshotForm from "../components/SnapshotForm";
import SectionHeading from "../components/SectionHeading";
import StoreDashboard from "../components/StoreDashboard";
import StoreSelect from "../components/StoreSelect";
import { useReviews } from "../hooks/ReviewsContext";
import { googleReviewsApi } from "../services/reviewsApi";
import styles from "../reviews.module.css";
import { errorMessage, formatDate, formatNumber, formatText } from "../utils/format";

function StoreTrendContent() {
  const { t, stores } = useReviews();
  const s = t.store;
  const toast = useReviewsToast();
  const queryClient = useQueryClient();
  const [storeId, setStoreId] = useState(() => {
    const requested =
      typeof window === "undefined"
        ? null
        : new URLSearchParams(window.location.search).get("store");
    return stores.some((store) => store.storeId === requested)
      ? (requested ?? "")
      : (stores[0]?.storeId ?? "");
  });

  const snapshots = useQuery({
    queryKey: googleReviewsQueryKeys.snapshots(storeId),
    queryFn: () => googleReviewsApi.listSnapshots(storeId),
    enabled: storeId !== "",
  });

  const create = useMutation({
    mutationFn: (input: CreateGoogleSnapshotRequest) => googleReviewsApi.createSnapshot(input),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["google-reviews", "snapshots"] });
      void queryClient.invalidateQueries({ queryKey: ["google-reviews", "metrics"] });
      toast.success(s.snapshotSaved);
    },
    onError: (error) => toast.error(errorMessage(error, t.common.saveError)),
  });

  const snapshotItems = snapshots.data ?? [];

  return (
    <>
      <div className={styles.toolbar}>
        <StoreSelect label={s.selectStore} value={storeId} onChange={setStoreId} />
      </div>

      {storeId ? <StoreDashboard storeId={storeId} /> : null}

      <SectionHeading index="S" title={s.snapshotsTitle} />
      <QueryState
        isLoading={snapshots.isLoading}
        isError={snapshots.isError}
        isEmpty={snapshotItems.length === 0}
      >
        <div className={styles.tableWrap}>
          <table className={styles.table}>
            <thead>
              <tr>
                <th>{s.observedDate}</th>
                <th>{s.reviewTotal}</th>
                <th>{s.averageRating}</th>
                <th>{s.source}</th>
                <th>{s.capturedBy}</th>
                <th>{s.captureStatus}</th>
                <th>{s.evidenceUrl}</th>
              </tr>
            </thead>
            <tbody>
              {snapshotItems.map((item) => (
                <tr key={item.id}>
                  <td>{formatDate(item.observedDate)}</td>
                  <td>{formatNumber(item.reviewTotal)}</td>
                  <td>{formatNumber(item.averageRating, 2)}</td>
                  <td>{formatText(item.source)}</td>
                  <td>{formatText(item.capturedBy)}</td>
                  <td>{formatText(item.captureStatus)}</td>
                  <td>
                    {item.evidenceUrl ? (
                      <a href={item.evidenceUrl} target="_blank" rel="noopener noreferrer">
                        {s.evidenceUrl}
                      </a>
                    ) : (
                      "—"
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </QueryState>

      <SnapshotForm
        storeId={storeId}
        onStoreChange={setStoreId}
        saving={create.isPending}
        onSubmit={(input) => create.mutate(input)}
        onInvalid={(message) => toast.error(message)}
      />
    </>
  );
}

export default function StoreTrendPage() {
  return (
    <ReviewsFrame tab="store">
      <StoreTrendContent />
    </ReviewsFrame>
  );
}
