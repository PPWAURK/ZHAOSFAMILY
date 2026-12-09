"use client";

import { useState, type FormEvent } from "react";

import type { InventoryCopy } from "@/features/inventory/constants/inventory-copy";
import type { OverviewLine } from "@/features/inventory/types/bureau";
import { TextField } from "@/shared/ui";
import styles from "@/features/inventory/inventory-tabs.module.css";

type Props = {
  copy: InventoryCopy;
  line: OverviewLine;
  onCount: (countedQuantity: number) => Promise<void>;
  onInvalid: () => void;
};

/** Row action: "Count" opens an inline field for the physically counted quantity. */
export default function StockCountCell({ copy, line, onCount, onInvalid }: Props) {
  const [draft, setDraft] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const t = copy.overview;
  const name = [line.nameCn, line.unit].filter(Boolean).join(" ");

  async function handleSubmit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    const value = (draft ?? "").trim();
    if (!/^\d+$/.test(value)) {
      onInvalid();
      return;
    }
    setIsSaving(true);
    try {
      await onCount(Number(value));
      setDraft(null);
    } finally {
      setIsSaving(false);
    }
  }

  if (draft === null) {
    return (
      <button
        type="button"
        className={styles.countButton}
        onClick={() => setDraft(String(line.stock))}
      >
        {t.count}
      </button>
    );
  }

  return (
    <form className={styles.countForm} onSubmit={(event) => void handleSubmit(event)}>
      <TextField
        autoFocus
        className={styles.countInput}
        inputMode="numeric"
        aria-label={t.countPrompt(name, line.stock)}
        title={t.countPrompt(name, line.stock)}
        value={draft}
        onChange={(event) => setDraft(event.target.value)}
        onFocus={(event) => event.target.select()}
        onKeyDown={(event) => {
          if (event.key === "Escape") setDraft(null);
        }}
      />
      <button type="submit" className={styles.linkButton} disabled={isSaving}>
        {t.confirm}
      </button>
      <button type="button" className={styles.linkButton} onClick={() => setDraft(null)}>
        {t.cancel}
      </button>
    </form>
  );
}
