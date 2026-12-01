import type { ExamCategory, ExamPoolCheck, KnowledgeMaterial } from "@zhao/types";

import type { ExamBankCopy } from "../constants/exam-bank-copy";
import styles from "../exams.module.css";
import { EXAM_DIFFICULTIES } from "../utils/difficultyTargets";
import type { TemplateDraft } from "../utils/templateDraft";
import chips from "./ChipPicker.module.css";

const toggleIn = <T,>(list: readonly T[] | null, value: T): T[] =>
  (list ?? []).includes(value) ? (list ?? []).filter((v) => v !== value) : [...(list ?? []), value];

export const optionalInt = (value: string): number | null => (value.trim() ? Number(value) : null);

type SimplePoolFieldsProps = {
  draft: TemplateDraft;
  categories: ExamCategory[];
  materials: KnowledgeMaterial[];
  copy: ExamBankCopy;
  pool: ExamPoolCheck | null;
  onChange: (patch: Partial<TemplateDraft>) => void;
};

/** Simple template: counts per type, time limit and the draw scope filters. */
export default function SimplePoolFields({
  draft,
  categories,
  materials,
  copy,
  pool,
  onChange,
}: SimplePoolFieldsProps) {
  const labels = copy.templates;
  const isInsufficient = pool !== null && !pool.isSufficient;

  const chipGroup = <T extends string | number>(
    title: string,
    entries: ReadonlyArray<{ value: T; label: string }>,
    selected: readonly T[] | null,
    onToggle: (value: T) => void,
  ) => (
    <div className={chips.block}>
      <p className={chips.label}>
        {title}
        {selected?.length ? <span className={chips.count}>{selected.length}</span> : null}
      </p>
      <div className={chips.chips}>
        {entries.map((entry) => {
          const isOn = selected?.includes(entry.value) ?? false;
          return (
            <label key={entry.value} className={`${chips.chip} ${isOn ? chips.chipOn : ""}`}>
              <input type="checkbox" checked={isOn} onChange={() => onToggle(entry.value)} />
              {entry.label}
            </label>
          );
        })}
      </div>
    </div>
  );

  return (
    <>
      <p className={chips.label}>{labels.counts}</p>
      <div className={chips.counts}>
        {(["single", "multiple", "boolean"] as const).map((type) => {
          const key = `${type}Count` as const;
          return (
            <label key={type} className={styles.field}>
              {copy.types[type]}
              <input
                type="number"
                min={0}
                max={200}
                value={draft[key]}
                onChange={(e) => onChange({ [key]: Number(e.target.value) })}
              />
            </label>
          );
        })}
        <label className={styles.field}>
          {labels.timeLimit}
          <input
            type="number"
            min={1}
            max={600}
            value={draft.timeLimitMinutes ?? ""}
            onChange={(e) => onChange({ timeLimitMinutes: optionalInt(e.target.value) })}
          />
        </label>
      </div>
      {pool ? (
        <p className={`${chips.pool} ${isInsufficient ? chips.poolBad : ""}`}>
          {labels.poolCheck(pool.available.single, pool.available.multiple, pool.available.boolean)}
          {isInsufficient ? ` ${labels.insufficient}` : ""}
        </p>
      ) : null}

      {chipGroup(
        labels.categories,
        categories.map((c) => ({ value: c.id, label: `${c.nameZh} / ${c.nameFr}` })),
        draft.categoryIds,
        (id) => onChange({ categoryIds: toggleIn(draft.categoryIds, id) }),
      )}
      {chipGroup(
        labels.materials,
        materials.map((m) => ({ value: m.id, label: m.title })),
        draft.materialIds,
        (id) => onChange({ materialIds: toggleIn(draft.materialIds, id) }),
      )}
      {chipGroup(
        labels.difficulties,
        EXAM_DIFFICULTIES.map((d) => ({ value: d, label: copy.difficulties[d] })),
        draft.difficulties,
        (d) => onChange({ difficulties: toggleIn(draft.difficulties, d) }),
      )}
    </>
  );
}
