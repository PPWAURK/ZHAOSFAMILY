"use client";

import { useState } from "react";
import type { ExamDifficultyCounts } from "@zhao/types";

import { Field, TextField } from "@/shared/ui";
import type { ExamBankCopy } from "../constants/exam-bank-copy";
import type { ExamMaterialCopy } from "../constants/exam-material-copy";
import styles from "../exams.module.css";
import {
  DIFFICULTY_PROFILES,
  DIFFICULTY_PROFILE_KEYS,
  EXAM_DIFFICULTIES,
  emptyDifficultyCounts,
  splitByRatio,
  sumCounts,
  toCount,
} from "../utils/difficultyTargets";
import ui from "./GenerationUi.module.css";

type DifficultyTargetsInputProps = {
  value: ExamDifficultyCounts | null;
  copy: ExamBankCopy;
  labels: ExamMaterialCopy["targets"];
  onChange: (value: ExamDifficultyCounts | null) => void;
};

/**
 * Per-difficulty bank targets. A total plus a profile preset (5:3:2, 4:3:3,
 * 2:3:5) fills the three numbers; they stay editable. Clearing sets null.
 */
export default function DifficultyTargetsInput({
  value,
  copy,
  labels,
  onChange,
}: DifficultyTargetsInputProps) {
  const [total, setTotal] = useState(() => (value ? String(sumCounts(value)) : ""));
  const counts = value ?? emptyDifficultyCounts();

  return (
    <fieldset className={ui.targets}>
      <legend className={ui.targetsLegend}>{labels.title}</legend>
      <p className={styles.muted}>{labels.hint}</p>
      <div className={ui.targetsRow}>
        <Field label={labels.total} className={ui.narrow}>
          <TextField
            type="number"
            min={0}
            max={1000}
            value={total}
            onChange={(e) => setTotal(e.target.value)}
          />
        </Field>
        <div className={ui.presets}>
          {DIFFICULTY_PROFILE_KEYS.map((key) => (
            <button
              key={key}
              type="button"
              className={ui.preset}
              disabled={toCount(total) === 0}
              onClick={() => onChange(splitByRatio(toCount(total), DIFFICULTY_PROFILES[key]))}
            >
              {labels.profiles[key]}
            </button>
          ))}
        </div>
      </div>
      <div className={ui.targetsRow}>
        {EXAM_DIFFICULTIES.map((d) => (
          <Field key={d} label={copy.difficulties[d]} className={ui.narrow}>
            <TextField
              type="number"
              min={0}
              max={1000}
              value={value ? counts[d] : ""}
              onChange={(e) => onChange({ ...counts, [d]: toCount(e.target.value) })}
            />
          </Field>
        ))}
        <span className={ui.sum}>{value ? labels.sum(sumCounts(value)) : labels.none}</span>
        <button
          type="button"
          className={styles.button}
          disabled={value === null}
          onClick={() => {
            setTotal("");
            onChange(null);
          }}
        >
          {labels.clear}
        </button>
      </div>
    </fieldset>
  );
}
