"use client";

import { useState, type FormEvent } from "react";

import type { GoogleMonthlyMetricItem } from "@zhao/types";

import { Button, TextField } from "@/shared/ui";
import { useReviews } from "../hooks/ReviewsContext";
import styles from "../reviews.module.css";

type AnomalyEditorProps = {
  item: GoogleMonthlyMetricItem;
  saving: boolean;
  onSave: (anomalyNote: string | null) => void;
};

export default function AnomalyEditor({ item, saving, onSave }: AnomalyEditorProps) {
  const { t } = useReviews();
  const [note, setNote] = useState(item.anomalyNote ?? "");

  function handleSubmit(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    onSave(note.trim() ? note.trim() : null);
  }

  return (
    <form className={styles.inlineForm} onSubmit={handleSubmit}>
      <TextField
        value={note}
        aria-label={t.overview.anomaly}
        placeholder={t.overview.anomaly}
        onChange={(event) => setNote(event.target.value)}
      />
      <Button variant="primary" type="submit" disabled={saving}>
        {saving ? t.common.saving : t.common.save}
      </Button>
    </form>
  );
}
