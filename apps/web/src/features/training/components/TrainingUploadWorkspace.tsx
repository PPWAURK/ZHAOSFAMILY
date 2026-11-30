"use client";

import Link from "next/link";

import type { QueuedTrainingFile } from "@/features/training/utils/trainingUploadQueue";
import TrainingUploadQueueItem from "./TrainingUploadQueueItem";
import type { TrainingUploadPosition } from "./TrainingUploadPositionPicker";
import styles from "./training-upload.module.css";

type TrainingUploadWorkspaceProps = {
  isRequired: boolean;
  isPrintable: boolean;
  shouldNotify: boolean;
  isUploading: boolean;
  /** Set once the user tried to submit, so missing positions get highlighted. */
  showValidation: boolean;
  pendingFileCount: number;
  positionOptions: TrainingUploadPosition[];
  positionsError: string;
  queuedFiles: QueuedTrainingFile[];
  onAddFiles: (files: File[]) => void;
  onClearUploadedFiles: () => void;
  onItemChange: (itemId: string, changes: Partial<QueuedTrainingFile>) => void;
  onTogglePosition: (itemId: string, positionCode: string) => void;
  onApplyPositionsToAll: (itemId: string) => void;
  onRemoveFile: (itemId: string) => void;
  onRequiredChange: (isRequired: boolean) => void;
  onPrintableChange: (isPrintable: boolean) => void;
  onNotifyChange: (shouldNotify: boolean) => void;
  onUpload: () => void;
  t: {
    page: {
      stepLabel: string;
      stepDetail: string;
    };
  };
  pageStyles: Record<string, string>;
};

function getSubmitLabel(
  isUploading: boolean,
  pendingFileCount: number,
  hasFailed: boolean,
): string {
  if (isUploading) return "正在上传...";
  if (pendingFileCount === 0) return "没有待上传的资料";
  return hasFailed
    ? `重试并上传 ${pendingFileCount} 份资料`
    : `上传 ${pendingFileCount} 份资料`;
}

export default function TrainingUploadWorkspace({
  isRequired,
  isPrintable,
  shouldNotify,
  isUploading,
  showValidation,
  pendingFileCount,
  positionOptions,
  positionsError,
  queuedFiles,
  onAddFiles,
  onClearUploadedFiles,
  onItemChange,
  onTogglePosition,
  onApplyPositionsToAll,
  onRemoveFile,
  onRequiredChange,
  onPrintableChange,
  onNotifyChange,
  onUpload,
  t,
  pageStyles,
}: TrainingUploadWorkspaceProps) {
  const hasPdf = queuedFiles.some((item) => item.file.type === "application/pdf");
  const hasFailed = queuedFiles.some((item) => item.status === "failed");
  const hasUploaded = queuedFiles.some((item) => item.status === "uploaded");

  function handleFileChange(event: React.ChangeEvent<HTMLInputElement>): void {
    onAddFiles(Array.from(event.target.files || []));
    event.target.value = "";
  }

  function handleDrop(event: React.DragEvent<HTMLLabelElement>): void {
    event.preventDefault();
    onAddFiles(Array.from(event.dataTransfer.files || []));
  }

  return (
    <section className={styles.workspace}>
      <div className={styles.intro}>
        <p className={pageStyles.pageStep}>
          <span className={pageStyles.stepBadge}>{t.page.stepLabel}</span>
          <span>{t.page.stepDetail}</span>
        </p>
        <h2 className={styles.title}>一次上传多份培训资料</h2>
        <p className={styles.hint}>
          选好文件后，在每份资料下方勾选它适用的岗位（可多选），再一次提交即可。
        </p>
        {positionsError ? (
          <p className={pageStyles.materialLoadError}>{positionsError}</p>
        ) : null}
        <label
          className={styles.dropzone}
          onDragOver={(event) => event.preventDefault()}
          onDrop={handleDrop}
        >
          <span className={styles.dropzoneAction}>选择或拖入文件</span>
          <span>支持一次加入多个文件 · 单个文件最大 5GB</span>
          <input
            type="file"
            className={styles.fileInput}
            accept="video/mp4,video/quicktime,image/jpeg,image/png,image/webp,image/gif,application/pdf,audio/mpeg,audio/mp4"
            multiple
            disabled={isUploading}
            onChange={handleFileChange}
          />
        </label>
        <div className={styles.toggles}>
          <label className={styles.toggle}>
            <input
              type="checkbox"
              checked={isRequired}
              onChange={(event) => onRequiredChange(event.target.checked)}
            />
            全部设为必修
          </label>
          <label className={styles.toggle}>
            <input
              type="checkbox"
              checked={shouldNotify}
              onChange={(event) => onNotifyChange(event.target.checked)}
            />
            推送消息通知
          </label>
          {hasPdf ? (
            <label className={styles.toggle}>
              <input
                type="checkbox"
                checked={isPrintable}
                onChange={(event) => onPrintableChange(event.target.checked)}
              />
              允许 PDF 打印
            </label>
          ) : null}
        </div>
      </div>

      <div className={styles.queue}>
        <div className={styles.queueHeader}>
          <span>待上传资料 · {queuedFiles.length}</span>
          <Link href="/dashboard/training/materials">返回资料库</Link>
        </div>

        {queuedFiles.length > 0 ? (
          <div className={styles.cards}>
            {queuedFiles.map((item) => (
              <TrainingUploadQueueItem
                key={item.id}
                item={item}
                positionOptions={positionOptions}
                hasPositionError={
                  showValidation &&
                  item.positionIds.length === 0 &&
                  (item.status === "ready" || item.status === "failed")
                }
                isBusy={isUploading}
                canApplyToAll={pendingFileCount > 1}
                onChange={onItemChange}
                onTogglePosition={onTogglePosition}
                onApplyPositionsToAll={onApplyPositionsToAll}
                onRemove={onRemoveFile}
              />
            ))}
          </div>
        ) : (
          <p className={styles.empty}>还没有文件。选择文件后，每份资料会显示为一张卡片。</p>
        )}

        <div className={styles.footer}>
          {hasUploaded ? (
            <button
              type="button"
              className={styles.linkButton}
              onClick={onClearUploadedFiles}
              disabled={isUploading}
            >
              清除已完成项
            </button>
          ) : (
            <span />
          )}
          <button
            type="button"
            className={styles.submitButton}
            disabled={pendingFileCount === 0 || isUploading}
            onClick={onUpload}
          >
            {getSubmitLabel(isUploading, pendingFileCount, hasFailed)}
          </button>
        </div>
      </div>
    </section>
  );
}
