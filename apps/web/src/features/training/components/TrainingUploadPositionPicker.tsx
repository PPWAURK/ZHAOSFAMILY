"use client";

import { useMemo, useState } from "react";

import {
  getTrainingPositionLabel,
  getTrainingPositionSecondaryLabel,
} from "@/features/training/utils/trainingPositions";
import { TextField } from "@/shared/ui";
import styles from "./training-upload.module.css";

export type TrainingUploadPosition = {
  code: string;
  isActive: boolean;
  name?: Record<string, string>;
};

type TrainingUploadPositionPickerProps = {
  fileName: string;
  options: TrainingUploadPosition[];
  selectedCodes: string[];
  hasError: boolean;
  isDisabled: boolean;
  onToggle: (positionCode: string) => void;
};

function getSearchText(position: TrainingUploadPosition): string {
  return [
    position.code,
    getTrainingPositionLabel(position, "zh"),
    getTrainingPositionSecondaryLabel(position, "zh"),
  ]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();
}

export default function TrainingUploadPositionPicker({
  fileName,
  options,
  selectedCodes,
  hasError,
  isDisabled,
  onToggle,
}: TrainingUploadPositionPickerProps) {
  const [query, setQuery] = useState("");
  const visibleOptions = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();

    return normalizedQuery
      ? options.filter((option) => getSearchText(option).includes(normalizedQuery))
      : options;
  }, [options, query]);

  return (
    <div
      className={hasError ? styles.positionPickerInvalid : styles.positionPicker}
      role="group"
      aria-label={`${fileName} 适用岗位（可多选）`}
    >
      <div className={styles.positionPickerHeader}>
        <span>适用岗位（可多选）</span>
        <strong>{selectedCodes.length > 0 ? `已选 ${selectedCodes.length} 个` : "尚未选择"}</strong>
      </div>
      <TextField
        type="search"
        value={query}
        disabled={isDisabled}
        onChange={(event) => setQuery(event.target.value)}
        placeholder="搜索岗位，例如：前厅、厨房、店长"
        aria-label={`搜索 ${fileName} 的适用岗位`}
      />
      <div className={styles.positionOptions}>
        {visibleOptions.map((option) => {
          const isSelected = selectedCodes.includes(option.code);

          return (
            <button
              key={option.code}
              type="button"
              className={isSelected ? styles.positionOptionActive : styles.positionOption}
              aria-pressed={isSelected}
              disabled={isDisabled}
              onClick={() => onToggle(option.code)}
            >
              <span>{getTrainingPositionLabel(option, "zh")}</span>
              <small>{getTrainingPositionSecondaryLabel(option, "zh")}</small>
            </button>
          );
        })}
        {visibleOptions.length === 0 ? (
          <p className={styles.positionEmpty}>没有匹配的岗位。</p>
        ) : null}
      </div>
      {hasError ? (
        <p className={styles.positionError} role="alert">
          请至少选择一个岗位。
        </p>
      ) : null}
    </div>
  );
}
