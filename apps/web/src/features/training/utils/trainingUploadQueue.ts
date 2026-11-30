import type { TrainingMediaUploadResult } from "@/features/training/types/training";

export const MAX_UPLOAD_BYTES = 5 * 1024 * 1024 * 1024;
export const AUTO_MEDIA_TYPE = "AUTO";

export const MEDIA_TYPE_OPTIONS = [
  { value: AUTO_MEDIA_TYPE, label: "自动识别" },
  { value: "VIDEO", label: "视频" },
  { value: "PDF", label: "PDF" },
  { value: "IMAGE", label: "图片" },
  { value: "ARTICLE", label: "文章" },
  { value: "QUIZ", label: "测验" },
  { value: "OTHER", label: "其他" },
] as const;

export type UploadStatus =
  | "ready"
  | "uploading"
  | "creating"
  | "uploaded"
  | "failed";

export type QueuedTrainingFile = {
  id: string;
  file: File;
  title: string;
  mediaType: string;
  positionIds: string[];
  status: UploadStatus;
  /** 0..1 fraction of the file bytes already sent. */
  progress: number;
  error: string;
  /** Kept after a successful upload so a retry skips re-sending the file. */
  uploaded?: TrainingMediaUploadResult;
  materialId?: number | string;
};

export function getFileBaseName(fileName: string): string {
  return fileName.replace(/\.[^.]+$/, "") || fileName;
}

export function getMediaTypeForFile(file: Pick<File, "type">): string {
  if (file.type === "application/pdf") return "PDF";
  if (file.type.startsWith("video/")) return "VIDEO";
  if (file.type.startsWith("image/")) return "IMAGE";
  return "OTHER";
}

export function resolveMediaType(item: QueuedTrainingFile): string {
  return item.mediaType === AUTO_MEDIA_TYPE
    ? getMediaTypeForFile(item.file)
    : item.mediaType;
}

export function formatFileSize(size: number): string {
  if (!Number.isFinite(size)) return "-";
  if (size < 1024) return `${size} B`;
  if (size < 1024 * 1024) return `${(size / 1024).toFixed(1)} KB`;
  return `${(size / (1024 * 1024)).toFixed(1)} MB`;
}

export function createQueuedFile(file: File, id: string): QueuedTrainingFile {
  return {
    id,
    file,
    title: getFileBaseName(file.name),
    mediaType: AUTO_MEDIA_TYPE,
    positionIds: [],
    status: "ready",
    progress: 0,
    error: "",
  };
}

export function splitOversizedFiles(files: File[]): {
  accepted: File[];
  oversizedCount: number;
} {
  const accepted = files.filter((file) => file.size <= MAX_UPLOAD_BYTES);

  return { accepted, oversizedCount: files.length - accepted.length };
}

export function toggleItemPosition(
  item: QueuedTrainingFile,
  positionCode: string,
): QueuedTrainingFile {
  const positionIds = item.positionIds.includes(positionCode)
    ? item.positionIds.filter((code) => code !== positionCode)
    : [...item.positionIds, positionCode];

  return { ...item, positionIds, error: "" };
}

/** Copies one material's positions onto every material that is not done yet. */
export function applyPositionsToAll(
  items: QueuedTrainingFile[],
  positionIds: string[],
): QueuedTrainingFile[] {
  return items.map((item) =>
    item.status === "uploaded" ? item : { ...item, positionIds: [...positionIds] },
  );
}

export function isPendingItem(item: QueuedTrainingFile): boolean {
  return item.status === "ready" || item.status === "failed";
}

export function getPendingItems(
  items: QueuedTrainingFile[],
): QueuedTrainingFile[] {
  return items.filter(isPendingItem);
}

/** Pending materials that still have no position selected. */
export function getItemsMissingPositions(
  items: QueuedTrainingFile[],
): QueuedTrainingFile[] {
  return getPendingItems(items).filter((item) => item.positionIds.length === 0);
}
