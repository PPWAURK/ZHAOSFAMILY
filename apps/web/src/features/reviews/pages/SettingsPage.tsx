"use client";

import { useState } from "react";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { googleReviewsQueryKeys } from "@zhao/api";
import type { GoogleReviewStoreItem, UpdateGoogleReviewStoreRequest } from "@zhao/types";

import { fetchRestaurants } from "@/features/stores/services/restaurantsApi";
import { Button } from "@/shared/ui";
import { useReviewsToast } from "../hooks/useReviewsToast";

import ReviewsFrame from "../components/ReviewsFrame";
import StoreSettingsForm from "../components/StoreSettingsForm";
import { useReviews } from "../hooks/ReviewsContext";
import { googleReviewsApi } from "../services/reviewsApi";
import styles from "../reviews.module.css";
import { errorMessage, formatDateTime, formatNumber, formatText } from "../utils/format";

function SettingsContent() {
  const { t, stores } = useReviews();
  const s = t.settings;
  const toast = useReviewsToast();
  const queryClient = useQueryClient();
  const [editingId, setEditingId] = useState<string | null>(null);

  // Restaurants only feed the "linked restaurant" picker; a failure must not block the page.
  const restaurants = useQuery({
    queryKey: ["google-reviews", "restaurants"],
    queryFn: fetchRestaurants,
  });

  const save = useMutation({
    mutationFn: ({ storeId, input }: { storeId: string; input: UpdateGoogleReviewStoreRequest }) =>
      googleReviewsApi.updateStore(storeId, input),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: googleReviewsQueryKeys.stores() });
      setEditingId(null);
      toast.success(t.common.saved);
    },
    onError: (error) => toast.error(errorMessage(error, t.common.saveError)),
  });

  const editing: GoogleReviewStoreItem | undefined = stores.find(
    (item) => item.storeId === editingId,
  );

  return (
    <>
      {editing ? (
        <StoreSettingsForm
          key={editing.storeId}
          store={editing}
          restaurants={restaurants.data ?? []}
          saving={save.isPending}
          onSubmit={(input) => save.mutate({ storeId: editing.storeId, input })}
          onCancel={() => setEditingId(null)}
          onInvalid={(message) => toast.error(message)}
        />
      ) : null}
      <div className={styles.tableWrap}>
        <table className={styles.table}>
          <thead>
            <tr>
              <th>{t.common.store}</th>
              <th>{s.target}</th>
              <th>{s.mode}</th>
              <th>{s.active}</th>
              <th>{s.region}</th>
              <th>{s.manager}</th>
              <th>{s.reviewer}</th>
              <th>{s.lastSync}</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {stores.map((store) => (
              <tr key={store.storeId}>
                <td className={styles.strong}>
                  {store.storeName}
                  <span className={styles.muted}> {store.storeId}</span>
                </td>
                <td>{formatNumber(store.monthlyReviewTarget)}</td>
                <td>{t.modes[store.collectionMode]}</td>
                <td>{store.isActive ? "✓" : "—"}</td>
                <td>{formatText(store.region)}</td>
                <td>{store.manager?.name ?? "—"}</td>
                <td>{store.reviewer?.name ?? "—"}</td>
                <td>
                  {store.lastSyncAt ? formatDateTime(store.lastSyncAt) : s.never}
                  {store.lastSyncStatus ? ` (${store.lastSyncStatus})` : ""}
                </td>
                <td>
                  <Button variant="ghost" onClick={() => setEditingId(store.storeId)}>
                    {t.common.edit}
                  </Button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}

export default function SettingsPage() {
  return (
    <ReviewsFrame tab="settings" requireManage>
      <SettingsContent />
    </ReviewsFrame>
  );
}
