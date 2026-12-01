import type { ExamResultQuery, ExamTemplate } from "@zhao/types";

import type { RestaurantApiRecord } from "@/features/stores/types/store";

import type { ExamBankCopy } from "../constants/exam-bank-copy";
import styles from "./FilterToolbar.module.css";

type Props = {
  copy: ExamBankCopy;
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
  query,
  templates,
  restaurants,
  templateTitle,
  onFilter,
}: Props) {
  const labels = copy.results;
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
        <label className={styles.field}>
          {labels.filters.template}
          <select
            value={query.templateId ?? ""}
            onChange={(e) =>
              onFilter({ templateId: e.target.value ? Number(e.target.value) : undefined })
            }
          >
            <option value="">{labels.passedOptions.all}</option>
            {templates.map((t) => (
              <option key={t.id} value={t.id}>
                {templateTitle(t)}
              </option>
            ))}
          </select>
        </label>
        <label className={styles.field}>
          {labels.filters.restaurant}
          <select
            value={query.restaurantId ?? ""}
            onChange={(e) =>
              onFilter({ restaurantId: e.target.value ? Number(e.target.value) : undefined })
            }
          >
            <option value="">{labels.passedOptions.all}</option>
            {restaurants.map((r) => (
              <option key={r.id} value={r.id}>
                {r.name}
              </option>
            ))}
          </select>
        </label>
        <label className={styles.field}>
          {labels.filters.from}
          <input
            type="date"
            value={query.from ?? ""}
            onChange={(e) => onFilter({ from: e.target.value || undefined })}
          />
        </label>
        <label className={styles.field}>
          {labels.filters.to}
          <input
            type="date"
            value={query.to?.slice(0, 10) ?? ""}
            onChange={(e) =>
              onFilter({ to: e.target.value ? `${e.target.value}T23:59:59.999Z` : undefined })
            }
          />
        </label>
        <label className={`${styles.field} ${styles.search}`}>
          {labels.filters.search}
          <input
            type="search"
            defaultValue={query.q ?? ""}
            maxLength={100}
            onBlur={(e) => onFilter({ q: e.target.value.trim() || undefined })}
          />
        </label>
      </div>
    </div>
  );
}
