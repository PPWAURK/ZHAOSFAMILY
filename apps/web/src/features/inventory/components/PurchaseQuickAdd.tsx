"use client";

import { useState, type FormEvent } from "react";

import type { InventoryCopy } from "@/features/inventory/constants/inventory-copy";
import { createPurchase } from "@/features/inventory/services/bureauInventoryApi";
import type { OfficeProduct } from "@/features/inventory/types/bureau";
import { getParisToday } from "@/features/inventory/utils/inventoryRecords";
import { resolvePrices, type PriceInput } from "@/features/inventory/utils/purchasePrice";
import { DatePicker, Field, Select, TextField } from "@/shared/ui";
import styles from "@/features/inventory/inventory-tabs.module.css";

type Props = {
  copy: InventoryCopy;
  products: OfficeProduct[];
  onCreated: () => void;
};

const NO_PRICE: PriceInput = { field: "total", text: "" };

/** One-line purchase entry: date, product, quantity, and unit price or total HT. */
export default function PurchaseQuickAdd({ copy, products, onCreated }: Props) {
  const t = copy.purchases;
  const [productId, setProductId] = useState("");
  const [date, setDate] = useState(getParisToday());
  const [quantity, setQuantity] = useState("");
  const [price, setPrice] = useState<PriceInput>(NO_PRICE);
  const [note, setNote] = useState("");
  const [error, setError] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const prices = resolvePrices(price, quantity);

  async function handleSubmit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    if (!productId || !date || !/^[1-9]\d*$/.test(quantity.trim()) || !prices.isValid) {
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
        ...(prices.totalValue === undefined ? {} : { totalPriceHt: prices.totalValue }),
        ...(note.trim() ? { note: note.trim() } : {}),
      });
      setQuantity("");
      setPrice(NO_PRICE);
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
      <Field label={t.date}>
        <DatePicker
          locale={copy.datePicker.locale}
          todayLabel={copy.datePicker.today}
          clearLabel={copy.datePicker.clear}
          value={date}
          onChange={setDate}
        />
      </Field>
      <Field label={copy.product} className={styles.fieldWide}>
        <Select value={productId} onChange={setProductId}>
          <option value="">{t.choose}</option>
          {products.map((p) => (
            <option key={p.id} value={p.id}>
              {[p.nameCn, p.unit, p.designationFr].filter(Boolean).join(" · ")}
            </option>
          ))}
        </Select>
      </Field>
      <Field label={t.quantity}>
        <TextField
          inputMode="numeric"
          value={quantity}
          onChange={(e) => setQuantity(e.target.value)}
        />
      </Field>
      <Field label={t.unitHtInput}>
        <TextField
          inputMode="decimal"
          value={prices.unit}
          onChange={(e) => setPrice({ field: "unit", text: e.target.value })}
        />
      </Field>
      <Field label={t.totalHt}>
        <TextField
          inputMode="decimal"
          value={prices.total}
          onChange={(e) => setPrice({ field: "total", text: e.target.value })}
        />
      </Field>
      <Field label={t.note} className={styles.fieldWide}>
        <TextField value={note} maxLength={255} onChange={(e) => setNote(e.target.value)} />
      </Field>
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
