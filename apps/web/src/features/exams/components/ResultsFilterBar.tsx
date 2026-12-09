import type { ExamResultQuery, ExamTemplate } from "@zhao/types";

import type { RestaurantApiRecord } from "@/features/stores/types/store";
import { DatePicker, Field, Select, TextField } from "@/shared/ui";

import type { ExamBankCopy } from "../constants/exam-bank-copy";
import type { ExamUiLanguage } from "../constants/exam-languages";
import styles from "./FilterToolbar.module.css";

const DATE_LOCALES: Record<ExamUiLanguage, string> = { zh: "zh-CN", en: "en-GB", fr: "fr-FR" };

type Props = {
  copy: ExamBankCopy;
  lang: ExamUiLanguage;
  query: ExamResultQuery;
  templates: readonly ExamTemplate[];
  restaurants: readonly RestaurantApiRecord[];
  templateTitle: (row: { titleZh: string; titleFr: string }) => string;
  onFilter: (patch: Partial<ExamResultQuery>) => void;
};

const PASSED_VALUES: Array<boolean | undefined> = [undefined, true, false];

/** Results filters: pass/fail as chips, the rest as a compact field row. */
export default function ResultsFilterBar({
  copy,
  lang,
  query,
  templates,
  restaurants,
  templateTitle,
  onFilter,
}: Props) {
  const labels = copy.results;
  const pickerText = {
    locale: DATE_LOCALES[lang],
    todayLabel: labels.filters.today,
    clearLabel: labels.filters.clear,
  };
  const passedLabel = (value: boolean | undefined) =>
    value === undefined ? labels.passedOptions.all : labels.passedOptions[String(value) as "true"];

  return (
    <div className={styles.toolbar}>
      <div className={styles.chips}>
        <span className={styles.chipsLabel}>{labels.filters.passed}</span>
        {PASSED_VALUES.map((value) => (
          <button
            key={String(value)}
            type="button"
            className={query.passed === value ? styles.chipOn : styles.chip}
            aria-pressed={query.passed === value}
            onClick={() => onFilter({ passed: value })}
          >
            {passedLabel(value)}
          </button>
        ))}
      </div>
      <div className={styles.fields}>
        <Field label={labels.filters.template}>
          <Select
            value={query.templateId ?? ""}
            onChange={(value) => onFilter({ templateId: value ? Number(value) : undefined })}
          >
            <option value="">{labels.passedOptions.all}</option>
            {templates.map((t) => (
              <option key={t.id} value={t.id}>
                {templateTitle(t)}
              </option>
            ))}
          </Select>
        </Field>
        <Field label={labels.filters.restaurant}>
          <Select
            value={query.restaurantId ?? ""}
            onChange={(value) => onFilter({ restaurantId: value ? Number(value) : undefined })}
          >
            <option value="">{labels.passedOptions.all}</option>
            {restaurants.map((r) => (
              <option key={r.id} value={r.id}>
                {r.name}
              </option>
            ))}
          </Select>
        </Field>
        <Field label={labels.filters.from}>
          <DatePicker
            {...pickerText}
            value={query.from ?? ""}
            onChange={(value) => onFilter({ from: value || undefined })}
          />
        </Field>
        <Field label={labels.filters.to}>
          <DatePicker
            {...pickerText}
            value={query.to?.slice(0, 10) ?? ""}
            onChange={(value) => onFilter({ to: value ? `${value}T23:59:59.999Z` : undefined })}
          />
        </Field>
        <Field label={labels.filters.search} className={styles.search}>
          <TextField
            type="search"
            defaultValue={query.q ?? ""}
            maxLength={100}
            onBlur={(e) => onFilter({ q: e.target.value.trim() || undefined })}
          />
        </Field>
      </div>
    </div>
  );
}
