"use client";

import { useState, type FormEvent } from "react";

import type { InventoryCopy } from "@/features/inventory/constants/inventory-copy";
import { createPurchase } from "@/features/inventory/services/bureauInventoryApi";
import type { OfficeProduct } from "@/features/inventory/types/bureau";
import { getParisToday } from "@/features/inventory/utils/inventoryRecords";
import styles from "@/features/inventory/inventory-tabs.module.css";

type Props = {
  copy: InventoryCopy;
  products: OfficeProduct[];
  onCreated: () => void;
};

const PRICE_PATTERN = /^\d+([.,]\d{1,2})?$/;

/** One-line purchase entry: date, product, quantity, invoice total HT. */
export default function PurchaseQuickAdd({ copy, products, onCreated }: Props) {
  const t = copy.purchases;
  const [productId, setProductId] = useState("");
  const [date, setDate] = useState(getParisToday());
  const [quantity, setQuantity] = useState("");
  const [total, setTotal] = useState("");
  const [note, setNote] = useState("");
  const [error, setError] = useState("");
  const [isSaving, setIsSaving] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    const priceText = total.trim();
    if (
      !productId ||
      !date ||
      !/^[1-9]\d*$/.test(quantity.trim()) ||
      (priceText && !PRICE_PATTERN.test(priceText))
    ) {
      setError(t.invalid);
      return;
    }
    setIsSaving(true);
    setError("");
    try {
      await createPurchase({
        productId: Number(productId),
        occurredOn: date,
        quantity: Number(quantity.trim()),
        ...(priceText ? { totalPriceHt: Number(priceText.replace(",", ".")) } : {}),
        ...(note.trim() ? { note: note.trim() } : {}),
      });
      setQuantity("");
      setTotal("");
      setNote("");
      onCreated();
    } catch (err) {
      setError(err instanceof Error ? err.message : t.invalid);
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <form className={styles.quickAdd} onSubmit={(e) => void handleSubmit(e)}>
      <label className={styles.field}>
        <span>{t.date}</span>
        <input type="date" value={date} onChange={(e) => setDate(e.target.value)} required />
      </label>
      <label className={`${styles.field} ${styles.fieldWide}`}>
        <span>{copy.product}</span>
        <select value={productId} onChange={(e) => setProductId(e.target.value)} required>
          <option value="">{t.choose}</option>
          {products.map((p) => (
            <option key={p.id} value={p.id}>
              {[p.nameCn, p.unit, p.designationFr].filter(Boolean).join(" · ")}
            </option>
          ))}
        </select>
      </label>
      <label className={styles.field}>
        <span>{t.quantity}</span>
        <input inputMode="numeric" value={quantity} onChange={(e) => setQuantity(e.target.value)} />
      </label>
      <label className={styles.field}>
        <span>{t.totalHt}</span>
        <input inputMode="decimal" value={total} onChange={(e) => setTotal(e.target.value)} />
      </label>
      <label className={`${styles.field} ${styles.fieldWide}`}>
        <span>{t.note}</span>
        <input value={note} maxLength={255} onChange={(e) => setNote(e.target.value)} />
      </label>
      <button type="submit" className={styles.primaryButton} disabled={isSaving}>
        {isSaving ? t.adding : t.add}
      </button>
      {error ? (
        <p className={styles.formError} role="alert">
          {error}
        </p>
      ) : null}
    </form>
  );
}
