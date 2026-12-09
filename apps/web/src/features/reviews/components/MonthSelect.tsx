"use client";

import { Field, Select } from "@/shared/ui";

import { useReviews } from "../hooks/ReviewsContext";

type MonthSelectProps = {
  months: string[];
  value: string | undefined;
  onChange: (month: string) => void;
};

export default function MonthSelect({ months, value, onChange }: MonthSelectProps) {
  const { t } = useReviews();
  return (
    <Field label={t.common.month}>
      <Select
        value={value ?? ""}
        onChange={onChange}
        options={months.map((month) => ({ value: month, label: month }))}
      />
    </Field>
  );
}
