"use client";

import { useState, type FormEvent } from "react";

import type { CreateGoogleSnapshotRequest } from "@zhao/types";

import { Button, DatePicker, Field, TextField } from "@/shared/ui";
import { useReviews } from "../hooks/ReviewsContext";
import styles from "../reviews.module.css";
import { dateLocale } from "../utils/date-locale";
import { toIsoDate } from "../utils/format";
import StoreSelect from "./StoreSelect";

type SnapshotFormProps = {
  storeId: string;
  onStoreChange: (storeId: string) => void;
  saving: boolean;
  onSubmit: (input: CreateGoogleSnapshotRequest) => void;
  onInvalid: (message: string) => void;
};

export default function SnapshotForm({
  storeId,
  onStoreChange,
  saving,
  onSubmit,
  onInvalid,
}: SnapshotFormProps) {
  const { t, lang } = useReviews();
  const s = t.store;
  const pickerText = {
    locale: dateLocale(lang),
    todayLabel: t.common.today,
    clearLabel: t.common.clear,
  };
  const [observedDate, setObservedDate] = useState(toIsoDate(new Date()));
  const [reviewTotal, setReviewTotal] = useState("");
  const [averageRating, setAverageRating] = useState("");
  const [evidenceUrl, setEvidenceUrl] = useState("");

  function handleSubmit(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    const total = Number(reviewTotal);
    if (!storeId || !observedDate) {
      onInvalid(t.common.required);
      return;
    }
    if (reviewTotal.trim() === "" || !Number.isInteger(total) || total < 0) {
      onInvalid(s.invalidNumber);
      return;
    }
    const rating = averageRating.trim() === "" ? null : Number(averageRating);
    if (rating !== null && (Number.isNaN(rating) || rating < 0 || rating > 5)) {
      onInvalid(t.common.required);
      return;
    }
    onSubmit({
      storeId,
      observedDate,
      reviewTotal: total,
      averageRating: rating,
      evidenceUrl: evidenceUrl.trim() ? evidenceUrl.trim() : null,
    });
    setReviewTotal("");
    setAverageRating("");
    setEvidenceUrl("");
  }

  return (
    <form className={styles.panel} onSubmit={handleSubmit}>
      <h2 className={styles.sectionTitle}>{s.addSnapshot}</h2>
      <div className={styles.editGrid}>
        <StoreSelect value={storeId} onChange={onStoreChange} />
        <Field label={s.observedDate}>
          <DatePicker {...pickerText} value={observedDate} onChange={setObservedDate} />
        </Field>
        <Field label={s.reviewTotal}>
          <TextField
            type="number"
            min={0}
            step={1}
            value={reviewTotal}
            onChange={(e) => setReviewTotal(e.target.value)}
          />
        </Field>
        <Field label={s.averageRating}>
          <TextField
            type="number"
            min={0}
            max={5}
            step={0.01}
            value={averageRating}
            onChange={(e) => setAverageRating(e.target.value)}
          />
        </Field>
        <Field className={styles.fullRow} label={s.evidenceUrl}>
          <TextField
            type="url"
            value={evidenceUrl}
            onChange={(e) => setEvidenceUrl(e.target.value)}
          />
        </Field>
      </div>
      <div className={styles.actions}>
        <Button variant="primary" type="submit" disabled={saving}>
          {saving ? t.common.saving : t.common.save}
        </Button>
      </div>
    </form>
  );
}
