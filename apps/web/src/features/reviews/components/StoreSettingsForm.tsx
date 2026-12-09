"use client";

import { useState, type FormEvent } from "react";

import type {
  GoogleCollectionMode,
  GoogleReviewStoreItem,
  UpdateGoogleReviewStoreRequest,
} from "@zhao/types";

import type { RestaurantApiRecord } from "@/features/stores/types/store";

import { Button, Checkbox, Field, RadioGroup, Select, TextField } from "@/shared/ui";
import { COLLECTION_MODES } from "../constants/reviews-constants";
import { useReviews } from "../hooks/ReviewsContext";
import styles from "../reviews.module.css";
import { parseOptionalInt } from "../utils/format";

type StoreSettingsFormProps = {
  store: GoogleReviewStoreItem;
  restaurants: RestaurantApiRecord[];
  saving: boolean;
  onSubmit: (input: UpdateGoogleReviewStoreRequest) => void;
  onCancel: () => void;
  onInvalid: (message: string) => void;
};

function emptyToNull(value: string): string | null {
  const trimmed = value.trim();
  return trimmed ? trimmed : null;
}

export default function StoreSettingsForm({
  store,
  restaurants,
  saving,
  onSubmit,
  onCancel,
  onInvalid,
}: StoreSettingsFormProps) {
  const { t } = useReviews();
  const s = t.settings;
  const [storeName, setStoreName] = useState(store.storeName);
  const [target, setTarget] = useState(store.monthlyReviewTarget?.toString() ?? "");
  const [mode, setMode] = useState<GoogleCollectionMode>(store.collectionMode);
  const [isActive, setIsActive] = useState(store.isActive);
  const [region, setRegion] = useState(store.region ?? "");
  const [mapsUrl, setMapsUrl] = useState(store.googleMapsUrl ?? "");
  const [gbpLocationId, setGbpLocationId] = useState(store.gbpLocationId ?? "");
  const [placeId, setPlaceId] = useState(store.placeId ?? "");
  const [restaurantId, setRestaurantId] = useState(store.restaurantId?.toString() ?? "");
  const [managerId, setManagerId] = useState(store.manager?.id.toString() ?? "");
  const [reviewerId, setReviewerId] = useState(store.reviewer?.id.toString() ?? "");

  function handleSubmit(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    const monthlyTarget = parseOptionalInt(target);
    const manager = parseOptionalInt(managerId);
    const reviewer = parseOptionalInt(reviewerId);
    if (!storeName.trim() || monthlyTarget === undefined) {
      onInvalid(t.common.required);
      return;
    }
    if (manager === undefined || reviewer === undefined) {
      onInvalid(s.invalidId);
      return;
    }
    onSubmit({
      storeName: storeName.trim(),
      monthlyReviewTarget: monthlyTarget,
      collectionMode: mode,
      isActive,
      region: emptyToNull(region),
      googleMapsUrl: emptyToNull(mapsUrl),
      gbpLocationId: emptyToNull(gbpLocationId),
      placeId: emptyToNull(placeId),
      restaurantId: restaurantId ? Number(restaurantId) : null,
      managerUserId: manager,
      reviewerUserId: reviewer,
    });
  }

  return (
    <form className={styles.panel} onSubmit={handleSubmit}>
      <h2 className={styles.sectionTitle}>
        {s.editStore} · {store.storeId}
      </h2>
      <div className={styles.editGrid}>
        <Field label={s.storeName}>
          <TextField value={storeName} onChange={(e) => setStoreName(e.target.value)} />
        </Field>
        <Field label={s.target}>
          <TextField
            type="number"
            min={0}
            step={1}
            value={target}
            onChange={(e) => setTarget(e.target.value)}
          />
        </Field>
        <RadioGroup
          legend={s.mode}
          value={mode}
          onChange={(value) => setMode(value as GoogleCollectionMode)}
          options={COLLECTION_MODES.map((value) => ({ value, label: t.modes[value] }))}
        />
        <Checkbox label={s.active} checked={isActive} onChange={setIsActive} />
        <Field label={s.region}>
          <TextField value={region} onChange={(e) => setRegion(e.target.value)} />
        </Field>
        <Field label={s.restaurant}>
          <Select
            value={restaurantId}
            onChange={setRestaurantId}
            options={[
              { value: "", label: s.notLinked },
              ...restaurants.map((restaurant) => ({
                value: String(restaurant.id),
                label: restaurant.name ?? String(restaurant.id),
              })),
            ]}
          />
        </Field>
        <Field className={styles.fullRow} label={s.mapsUrl}>
          <TextField type="url" value={mapsUrl} onChange={(e) => setMapsUrl(e.target.value)} />
        </Field>
        <Field label={s.gbpLocationId}>
          <TextField value={gbpLocationId} onChange={(e) => setGbpLocationId(e.target.value)} />
        </Field>
        <Field label={s.placeId}>
          <TextField value={placeId} onChange={(e) => setPlaceId(e.target.value)} />
        </Field>
        <Field label={s.manager}>
          <TextField
            type="number"
            min={1}
            step={1}
            value={managerId}
            onChange={(e) => setManagerId(e.target.value)}
          />
        </Field>
        <Field label={s.reviewer}>
          <TextField
            type="number"
            min={1}
            step={1}
            value={reviewerId}
            onChange={(e) => setReviewerId(e.target.value)}
          />
        </Field>
      </div>
      <div className={styles.actions}>
        <Button variant="primary" type="submit" disabled={saving}>
          {saving ? t.common.saving : t.common.save}
        </Button>
        <Button variant="ghost" onClick={onCancel} disabled={saving}>
          {t.common.cancel}
        </Button>
      </div>
    </form>
  );
}
