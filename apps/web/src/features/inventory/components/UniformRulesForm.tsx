"use client";

import { useState, type FormEvent } from "react";

import UniformRuleRow from "@/features/inventory/components/UniformRuleRow";
import type { UniformCopy } from "@/features/inventory/constants/uniform-copy";
import { saveUniformRules } from "@/features/inventory/services/uniformAdminApi";
import type { UniformOverview } from "@/features/inventory/types/uniforms";
import {
  draftFromOverview,
  rulesFromDraft,
  type RulesDraft,
} from "@/features/inventory/utils/uniformForm";
import { Field, TextField } from "@/shared/ui";
import styles from "@/features/inventory/uniforms.module.css";
import tabStyles from "@/features/inventory/inventory-tabs.module.css";

type Props = { copy: UniformCopy; data: UniformOverview; onSaved: () => void };

export default function UniformRulesForm({ copy, data, onSaved }: Props) {
  const [draft, setDraft] = useState<RulesDraft>(() => draftFromOverview(data));
  const [message, setMessage] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const linked = new Set(draft.items.flatMap((item) => item.productIds));

  async function handleSubmit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    const input = rulesFromDraft(draft);
    if (!input) {
      setMessage(copy.invalid);
      return;
    }
    setIsSaving(true);
    try {
      await saveUniformRules(input);
      setMessage(copy.saved);
      onSaved();
    } catch {
      setMessage(copy.saveError);
    } finally {
      setIsSaving(false);
    }
  }

  const replace = (next: RulesDraft["items"][number]) => {
    setMessage("");
    setDraft((prev) => ({
      ...prev,
      items: prev.items.map((item) => (item.id === next.id ? next : item)),
    }));
  };

  return (
    <form onSubmit={(event) => void handleSubmit(event)}>
      <h2 className={tabStyles.sectionTitle}>{copy.rulesTitle}</h2>
      <div className={tabStyles.tableWrap}>
        <table className={tabStyles.table}>
          <thead>
            <tr>
              <th>{copy.kind}</th>
              <th>{copy.perPerson}</th>
              <th>{copy.products}</th>
            </tr>
          </thead>
          <tbody>
            {data.items.map((item) => (
              <UniformRuleRow
                key={item.id}
                copy={copy}
                item={item}
                draft={draft.items.find((entry) => entry.id === item.id)!}
                products={data.products}
                linked={linked}
                onChange={replace}
              />
            ))}
          </tbody>
        </table>
      </div>
      <div className={styles.saveRow}>
        <Field label={copy.multiplier}>
          <TextField
            inputMode="numeric"
            value={draft.multiplier}
            onChange={(e) => setDraft((prev) => ({ ...prev, multiplier: e.target.value }))}
          />
        </Field>
        <button type="submit" className={tabStyles.primaryButton} disabled={isSaving}>
          {copy.save}
        </button>
        <span className={tabStyles.status} role="status">
          {message}
        </span>
      </div>
    </form>
  );
}
