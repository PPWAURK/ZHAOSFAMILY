import type {
  ExamCategory,
  ExamQuestionDifficulty,
  ExamQuestionQuery,
  ExamQuestionStatus,
  ExamQuestionType,
} from "@zhao/types";

import { Field, Select, TextField } from "@/shared/ui";
import type { ExamBankCopy } from "../constants/exam-bank-copy";
import { EXAM_DIFFICULTIES } from "../utils/difficultyTargets";
import styles from "./FilterToolbar.module.css";

const STATUSES: ExamQuestionStatus[] = ["DRAFT", "APPROVED", "REJECTED", "ARCHIVED"];
const TYPES: ExamQuestionType[] = ["single", "multiple", "boolean"];

type Props = {
  copy: ExamBankCopy;
  query: ExamQuestionQuery;
  categories: readonly ExamCategory[];
  onFilter: (patch: Partial<ExamQuestionQuery>) => void;
};

/** Review filters: status as chips, the rest as a compact field row. */
export default function ReviewFilterBar({ copy, query, categories, onFilter }: Props) {
  const labels = copy.review.filters;
  const statusChip = (value: ExamQuestionStatus | undefined, label: string) => (
    <button
      key={value ?? "all"}
      type="button"
      className={query.status === value ? styles.chipOn : styles.chip}
      aria-pressed={query.status === value}
      onClick={() => onFilter({ status: value })}
    >
      {label}
    </button>
  );

  return (
    <div className={styles.toolbar}>
      <div className={styles.chips}>
        <span className={styles.chipsLabel}>{labels.status}</span>
        {statusChip(undefined, copy.review.all)}
        {STATUSES.map((s) => statusChip(s, copy.questionStatuses[s]))}
      </div>
      <div className={styles.fields}>
        <Field label={labels.type}>
          <Select
            value={query.type ?? ""}
            onChange={(value) => onFilter({ type: (value || undefined) as ExamQuestionType })}
          >
            <option value="">{copy.review.all}</option>
            {TYPES.map((t) => (
              <option key={t} value={t}>
                {copy.types[t]}
              </option>
            ))}
          </Select>
        </Field>
        <Field label={labels.difficulty}>
          <Select
            value={query.difficulty ?? ""}
            onChange={(value) =>
              onFilter({ difficulty: (value || undefined) as ExamQuestionDifficulty })
            }
          >
            <option value="">{copy.review.all}</option>
            {EXAM_DIFFICULTIES.map((d) => (
              <option key={d} value={d}>
                {copy.difficulties[d]}
              </option>
            ))}
          </Select>
        </Field>
        <Field label={labels.category}>
          <Select
            value={query.categoryId ?? ""}
            onChange={(value) => onFilter({ categoryId: value ? Number(value) : undefined })}
          >
            <option value="">{copy.review.all}</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.nameZh} / {c.nameFr}
              </option>
            ))}
          </Select>
        </Field>
        <Field label={labels.job}>
          <TextField
            type="number"
            min={1}
            value={query.jobId ?? ""}
            onChange={(e) =>
              onFilter({ jobId: e.target.value ? Number(e.target.value) : undefined })
            }
          />
        </Field>
        <Field label={labels.search} className={styles.search}>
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
