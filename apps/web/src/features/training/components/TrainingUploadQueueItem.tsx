"use client";

import {
  MEDIA_TYPE_OPTIONS,
  formatFileSize,
  getMediaTypeForFile,
  type QueuedTrainingFile,
  type UploadStatus,
} from "@/features/training/utils/trainingUploadQueue";
import TrainingUploadPositionPicker, {
  type TrainingUploadPosition,
} from "./TrainingUploadPositionPicker";
import { Select, TextField } from "@/shared/ui";
import styles from "./training-upload.module.css";

type TrainingUploadQueueItemProps = {
  item: QueuedTrainingFile;
  positionOptions: TrainingUploadPosition[];
  hasPositionError: boolean;
  isBusy: boolean;
  canApplyToAll: boolean;
  onChange: (itemId: string, changes: Partial<QueuedTrainingFile>) => void;
  onTogglePosition: (itemId: string, positionCode: string) => void;
  onApplyPositionsToAll: (itemId: string) => void;
  onRemove: (itemId: string) => void;
};

const STATUS_LABELS: Record<UploadStatus, string> = {
  ready: "待上传",
  uploading: "上传中",
  creating: "创建资料中",
  uploaded: "已创建",
  failed: "失败，可重试",
};

function getStatusClassName(status: UploadStatus): string {
  if (status === "uploaded") return styles.statusUploaded;
  if (status === "failed") return styles.statusFailed;
  if (status === "ready") return styles.statusReady;
  return styles.statusActive;
}

export default function TrainingUploadQueueItem({
  item,
  positionOptions,
  hasPositionError,
  isBusy,
  canApplyToAll,
  onChange,
  onTogglePosition,
  onApplyPositionsToAll,
  onRemove,
}: TrainingUploadQueueItemProps) {
  const isEditable = item.status === "ready" || item.status === "failed";
  const isInFlight = item.status === "uploading" || item.status === "creating";
  const progressPercent = Math.round(
    (item.status === "creating" || item.status === "uploaded" ? 1 : item.progress) * 100,
  );

  return (
    <article className={styles.card} aria-label={item.file.name}>
      <div className={styles.cardHeader}>
        <div className={styles.cardFile}>
          <strong>{item.file.name}</strong>
          <span>
            {formatFileSize(item.file.size)} · {getMediaTypeForFile(item.file)}
          </span>
        </div>
        <div className={styles.cardStatus}>
          <span className={getStatusClassName(item.status)}>{STATUS_LABELS[item.status]}</span>
          <button
            type="button"
            onClick={() => onRemove(item.id)}
            disabled={isBusy || isInFlight}
            aria-label={`移除 ${item.file.name}`}
          >
            移除
          </button>
        </div>
      </div>

      {isInFlight || item.status === "uploaded" ? (
        <div
          className={styles.progress}
          role="progressbar"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={progressPercent}
          aria-label={`${item.file.name} 上传进度`}
        >
          <div className={styles.progressBar} style={{ width: `${progressPercent}%` }} />
        </div>
      ) : null}

      {item.error ? (
        <p className={styles.cardError} role="alert">
          {item.error}
        </p>
      ) : null}

      {isEditable ? (
        <>
          <div className={styles.cardFields}>
            <label className={styles.field}>
              资料标题
              <TextField
                type="text"
                value={item.title}
                maxLength={255}
                disabled={isBusy}
                onChange={(event) => onChange(item.id, { title: event.target.value })}
                placeholder="默认使用文件名"
              />
            </label>
            <div className={styles.field}>
              <span>资料类型</span>
              <Select
                aria-label="资料类型"
                value={item.mediaType}
                disabled={isBusy}
                onChange={(mediaType) => onChange(item.id, { mediaType })}
              >
                {MEDIA_TYPE_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </Select>
            </div>
          </div>
          <TrainingUploadPositionPicker
            fileName={item.file.name}
            options={positionOptions}
            selectedCodes={item.positionIds}
            hasError={hasPositionError}
            isDisabled={isBusy}
            onToggle={(code) => onTogglePosition(item.id, code)}
          />
          {canApplyToAll && item.positionIds.length > 0 ? (
            <button
              type="button"
              className={styles.linkButton}
              disabled={isBusy}
              onClick={() => onApplyPositionsToAll(item.id)}
            >
              把这 {item.positionIds.length} 个岗位应用到全部资料
            </button>
          ) : null}
        </>
      ) : null}
    </article>
  );
}
