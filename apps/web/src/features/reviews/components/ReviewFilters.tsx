"use client";

import type { FormEvent } from "react";

import type { GoogleReviewCategory, GoogleReviewHandlingStatus } from "@zhao/types";

import { Button, DatePicker, Field, Select, TextField } from "@/shared/ui";
import { REVIEW_CATEGORIES } from "../constants/reviews-constants";
import { useReviews } from "../hooks/ReviewsContext";
import styles from "../reviews.module.css";
import { dateLocale } from "../utils/date-locale";
import StoreSelect from "./StoreSelect";

export type ReviewFilterValues = {
  storeId: string;
  from: string;
  to: string;
  maxRating: number;
  status: GoogleReviewHandlingStatus | "NONE" | "";
  category: GoogleReviewCategory | "";
  search: string;
};

type ReviewFiltersProps = {
  values: ReviewFilterValues;
  onChange: (values: ReviewFilterValues) => void;
  onApply: () => void;
};

const RATINGS = [1, 2, 3, 4, 5];

export default function ReviewFilters({ values, onChange, onApply }: ReviewFiltersProps) {
  const { t, lang } = useReviews();
  const n = t.negative;
  const pickerText = {
    locale: dateLocale(lang),
    todayLabel: t.common.today,
    clearLabel: t.common.clear,
  };

  function patch(partial: Partial<ReviewFilterValues>): void {
    onChange({ ...values, ...partial });
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    onApply();
  }

  return (
    <form className={styles.filters} onSubmit={handleSubmit}>
      <StoreSelect allowAll value={values.storeId} onChange={(storeId) => patch({ storeId })} />
      <Field label={n.from}>
        <DatePicker {...pickerText} value={values.from} onChange={(from) => patch({ from })} />
      </Field>
      <Field label={n.to}>
        <DatePicker {...pickerText} value={values.to} onChange={(to) => patch({ to })} />
      </Field>
      <Field label={n.maxRating}>
        <Select
          value={String(values.maxRating)}
          onChange={(value) => patch({ maxRating: Number(value) })}
          options={RATINGS.map((rating) => ({ value: String(rating), label: `≤ ${rating}` }))}
        />
      </Field>
      <Field label={n.status}>
        <Select
          value={values.status}
          onChange={(status) => patch({ status: status as ReviewFilterValues["status"] })}
          options={[
            { value: "", label: t.common.all },
            { value: "À traiter", label: n.todo },
            { value: "Traité", label: n.done },
            { value: "NONE", label: n.noStatus },
          ]}
        />
      </Field>
      <Field label={n.category}>
        <Select
          value={values.category}
          onChange={(category) => patch({ category: category as ReviewFilterValues["category"] })}
          options={[
            { value: "", label: t.common.all },
            ...REVIEW_CATEGORIES.map((category) => ({
              value: category,
              label: t.categories[category],
            })),
          ]}
        />
      </Field>
      <Field label={n.search}>
        <TextField
          value={values.search}
          placeholder={n.searchPlaceholder}
          onChange={(e) => patch({ search: e.target.value })}
        />
      </Field>
      <Button variant="primary" type="submit">
        {n.search}
      </Button>
    </form>
  );
}
