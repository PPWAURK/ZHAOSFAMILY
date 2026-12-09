"use client";

import { Field, Select } from "@/shared/ui";

import { useReviews } from "../hooks/ReviewsContext";

type StoreSelectProps = {
  value: string;
  onChange: (storeId: string) => void;
  /** Adds an "all stores" option with an empty value. */
  allowAll?: boolean;
  label?: string;
};

export default function StoreSelect({
  value,
  onChange,
  allowAll = false,
  label,
}: StoreSelectProps) {
  const { t, stores } = useReviews();
  const options = [
    ...(allowAll ? [{ value: "", label: t.common.all }] : []),
    ...stores.map((store) => ({
      value: store.storeId,
      label: `${store.storeId} · ${store.storeName}`,
    })),
  ];
  return (
    <Field label={label ?? t.common.store}>
      <Select value={value} onChange={onChange} options={options} />
    </Field>
  );
}
