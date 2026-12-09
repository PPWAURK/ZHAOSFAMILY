import type { ExamCategory } from "@zhao/types";

import { Field, Select } from "@/shared/ui";

type CategorySelectProps = {
  label: string;
  emptyLabel: string;
  categories: readonly ExamCategory[];
  value: number | null;
  onChange: (categoryId: number | null) => void;
};

/** Exam category picker; the empty option means "no category". */
export default function CategorySelect({
  label,
  emptyLabel,
  categories,
  value,
  onChange,
}: CategorySelectProps) {
  return (
    <Field label={label}>
      <Select value={value ?? ""} onChange={(next) => onChange(next ? Number(next) : null)}>
        <option value="">{emptyLabel}</option>
        {categories.map((c) => (
          <option key={c.id} value={c.id}>
            {c.nameZh} / {c.nameFr}
          </option>
        ))}
      </Select>
    </Field>
  );
}
