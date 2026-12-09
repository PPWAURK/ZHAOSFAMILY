"use client";

import { useState } from "react";

import { Checkbox, Field, TextArea, TextField } from "@/shared/ui";
import styles from "@/features/suppliers/suppliers-page.module.css";

function toInitial(initial) {
  return {
    name: initial?.name || "",
    sortOrder: initial && Number.isFinite(initial.sortOrder) ? String(initial.sortOrder) : "",
    includeAllProductsInOrder: !!initial?.includeAllProductsInOrder,
    orderNotice: initial?.orderNotice || "",
    orderNoticeFr: initial?.orderNoticeFr || "",
  };
}

export default function SupplierForm({ initial, copy, submitting, onCancel, onSubmit }) {
  const [form, setForm] = useState(() => toInitial(initial));
  const [error, setError] = useState("");

  function patch(key, value) {
    setForm((prev) => ({ ...prev, [key]: value }));
  }

  async function submit(e) {
    e.preventDefault();
    setError("");
    if (!form.name.trim()) {
      setError(copy.validation.nameRequired);
      return;
    }
    const sort = form.sortOrder === "" ? undefined : Number(form.sortOrder);
    try {
      await onSubmit({
        name: form.name.trim(),
        sortOrder: Number.isFinite(sort) ? sort : undefined,
        includeAllProductsInOrder: form.includeAllProductsInOrder,
        orderNotice: form.orderNotice.trim(),
        orderNoticeFr: form.orderNoticeFr.trim(),
      });
    } catch (err) {
      setError(err?.message || copy.saveError);
    }
  }

  return (
    <form className={styles.panel} onSubmit={submit}>
      <div className={styles.panelHeader}>
        <h3 className={styles.panelTitle}>{initial?.id ? copy.editing : copy.newSupplierTitle}</h3>
      </div>

      <div className={styles.formGrid}>
        <Field label={`${copy.fieldName} *`} className={styles.fieldFull}>
          <TextField
            value={form.name}
            onChange={(e) => patch("name", e.target.value)}
            placeholder={copy.namePlaceholder}
            disabled={submitting}
          />
        </Field>

        <Field label={copy.fieldSortOrder}>
          <TextField
            type="number"
            value={form.sortOrder}
            onChange={(e) => patch("sortOrder", e.target.value)}
            min="0"
            disabled={submitting}
          />
        </Field>

        <div className={`${styles.field} ${styles.fieldFull}`}>
          <Checkbox
            label={copy.fieldIncludeAll}
            checked={!!form.includeAllProductsInOrder}
            onChange={(checked) => patch("includeAllProductsInOrder", checked)}
            disabled={submitting}
          />
        </div>

        <Field label={copy.fieldOrderNotice} className={styles.fieldFull}>
          <TextArea
            value={form.orderNotice}
            onChange={(e) => patch("orderNotice", e.target.value)}
            placeholder={copy.orderNoticePlaceholder}
            rows={4}
            maxLength={2000}
            disabled={submitting}
          />
        </Field>

        <Field label={copy.fieldOrderNoticeFr} className={styles.fieldFull}>
          <TextArea
            value={form.orderNoticeFr}
            onChange={(e) => patch("orderNoticeFr", e.target.value)}
            placeholder={copy.orderNoticeFrPlaceholder}
            rows={4}
            maxLength={2000}
            disabled={submitting}
          />
        </Field>
      </div>

      {error ? <span className={styles.formError}>{error}</span> : null}

      <div className={styles.formActions}>
        <button
          type="submit"
          className={`${styles.btn} ${styles.btnPrimary}`}
          disabled={submitting}
        >
          {submitting ? copy.saving : copy.save}
        </button>
        {onCancel ? (
          <button
            type="button"
            className={`${styles.btn} ${styles.btnGhost}`}
            onClick={onCancel}
            disabled={submitting}
          >
            {copy.cancel}
          </button>
        ) : null}
      </div>
    </form>
  );
}
