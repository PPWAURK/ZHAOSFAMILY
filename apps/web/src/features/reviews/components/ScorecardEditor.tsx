"use client";

import { useState, type FormEvent } from "react";

import type { GoogleScorecardItem, UpdateGoogleScorecardRequest } from "@zhao/types";

import { Button, TextField } from "@/shared/ui";
import { useReviews } from "../hooks/ReviewsContext";
import styles from "../reviews.module.css";
import { parseOptionalInt } from "../utils/format";

type ScorecardEditorProps = {
  item: GoogleScorecardItem;
  saving: boolean;
  onSave: (input: UpdateGoogleScorecardRequest) => void;
  onInvalid: (message: string) => void;
};

export default function ScorecardEditor({ item, saving, onSave, onInvalid }: ScorecardEditorProps) {
  const { t } = useReviews();
  const [caseCount, setCaseCount] = useState(item.caseCount === null ? "" : String(item.caseCount));
  const [scoreNote, setScoreNote] = useState(item.scoreNote ?? "");

  function handleSubmit(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    const parsed = parseOptionalInt(caseCount);
    if (parsed === undefined) {
      onInvalid(t.common.required);
      return;
    }
    onSave({ caseCount: parsed, scoreNote: scoreNote.trim() ? scoreNote.trim() : null });
  }

  return (
    <form className={styles.inlineForm} onSubmit={handleSubmit}>
      <TextField
        type="number"
        min={0}
        step={1}
        value={caseCount}
        aria-label={t.scorecard.caseCount}
        placeholder={t.scorecard.caseCount}
        className={styles.narrowInput}
        onChange={(event) => setCaseCount(event.target.value)}
      />
      <TextField
        value={scoreNote}
        aria-label={t.scorecard.scoreNote}
        placeholder={t.scorecard.scoreNote}
        onChange={(event) => setScoreNote(event.target.value)}
      />
      <Button variant="primary" type="submit" disabled={saving}>
        {saving ? t.common.saving : t.common.save}
      </Button>
    </form>
  );
}
