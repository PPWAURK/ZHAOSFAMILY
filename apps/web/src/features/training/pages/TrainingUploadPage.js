"use client";

import { useEffect, useMemo, useRef, useState } from "react";

import { useAuth } from "@/features/auth/context/AuthContext";
import TrainingLayout from "@/features/training/components/TrainingLayout";
import TrainingUploadWorkspace from "@/features/training/components/TrainingUploadWorkspace";
import { TRAINING_COPY } from "@/features/training/constants/training-copy";
import {
  createTrainingMaterial,
  fetchTrainingPositions,
  uploadTrainingMedia,
} from "@/features/training/services/trainingMediaApi";
import {
  DEFAULT_TRAINING_POSITION_TREE,
  flattenTrainingPositions,
  mergeDefaultTrainingPositions,
} from "@/features/training/utils/trainingPositions";
import {
  applyPositionsToAll,
  createQueuedFile,
  getItemsMissingPositions,
  getPendingItems,
  getFileBaseName,
  resolveMediaType,
  splitOversizedFiles,
  toggleItemPosition,
} from "@/features/training/utils/trainingUploadQueue";

const UPLOAD_PAGE_COPY = {
  zh: {
    shared: TRAINING_COPY.zh.shared,
    page: {
      topStage: "Training upload · MEDIA",
      kicker: "ZHAO's · Training · Media",
      title: "上传",
      titleEm: "培训",
      titleSuffix: "资料",
      lede: "将视频、PDF 或图片批量上传到本地 MinIO，并自动创建对应的课程资料。",
      stepLabel: "UPLOAD",
      stepDetail: "本地开发文件上传",
    },
  },
  en: {
    shared: TRAINING_COPY.en.shared,
    page: {
      topStage: "Training upload · MEDIA",
      kicker: "ZHAO's · Training · Media",
      title: "Upload",
      titleEm: " training",
      titleSuffix: " media",
      lede: "Batch upload videos, PDFs, or images to local MinIO and automatically create their course materials.",
      stepLabel: "UPLOAD",
      stepDetail: "Local development media upload",
    },
  },
  fr: {
    shared: TRAINING_COPY.fr.shared,
    page: {
      topStage: "Training upload · MEDIA",
      kicker: "ZHAO's · Training · Media",
      title: "Importer",
      titleEm: " un",
      titleSuffix: " support",
      lede: "Importez en lot des vidéos, PDF ou images vers MinIO local et créez automatiquement les supports de formation.",
      stepLabel: "UPLOAD",
      stepDetail: "Import média en développement local",
    },
  },
};

export default function TrainingUploadPage() {
  const { user, isLoading } = useAuth();
  const nextFileIdRef = useRef(0);
  const [queuedFiles, setQueuedFiles] = useState([]);
  const [uploadSummary, setUploadSummary] = useState(null);
  const [errorMessage, setErrorMessage] = useState("");
  const [isUploading, setIsUploading] = useState(false);
  const [showValidation, setShowValidation] = useState(false);
  const [positions, setPositions] = useState(DEFAULT_TRAINING_POSITION_TREE);
  const [positionsError, setPositionsError] = useState("");
  const [isRequired, setIsRequired] = useState(false);
  const [isPrintable, setIsPrintable] = useState(false);
  const [shouldNotify, setShouldNotify] = useState(true);

  const canCreateMaterial = user?.permissions?.includes("training.material.create");
  const positionOptions = useMemo(
    () =>
      flattenTrainingPositions(positions).filter((position) => position.isActive),
    [positions],
  );
  const pendingFileCount = getPendingItems(queuedFiles).length;

  useEffect(() => {
    let isActive = true;

    async function loadPositions() {
      try {
        const nextPositions = await fetchTrainingPositions();

        if (!isActive || nextPositions.length === 0) {
          return;
        }

        setPositions(mergeDefaultTrainingPositions(nextPositions));
        setPositionsError("");
      } catch (error) {
        if (isActive) {
          setPositionsError(error.message || "岗位列表加载失败，已使用默认岗位。");
        }
      }
    }

    void loadPositions();

    return () => {
      isActive = false;
    };
  }, []);

  function addFiles(files) {
    if (isUploading) return;

    const { accepted, oversizedCount } = splitOversizedFiles(files);

    if (accepted.length > 0) {
      setQueuedFiles((currentFiles) => [
        ...currentFiles,
        ...accepted.map((file) =>
          createQueuedFile(
            file,
            `${file.name}-${file.lastModified}-${nextFileIdRef.current++}`,
          ),
        ),
      ]);
    }

    setUploadSummary(null);
    setErrorMessage(
      oversizedCount > 0
        ? `${oversizedCount} 个文件超过 5GB，未加入上传队列。`
        : "",
    );
  }

  function updateQueuedFile(fileId, changes) {
    setQueuedFiles((currentFiles) =>
      currentFiles.map((item) =>
        item.id === fileId ? { ...item, ...changes } : item,
      ),
    );
  }

  function togglePosition(fileId, positionCode) {
    setQueuedFiles((currentFiles) =>
      currentFiles.map((item) =>
        item.id === fileId ? toggleItemPosition(item, positionCode) : item,
      ),
    );
  }

  function applyPositionsFrom(fileId) {
    setQueuedFiles((currentFiles) => {
      const source = currentFiles.find((item) => item.id === fileId);

      return source
        ? applyPositionsToAll(currentFiles, source.positionIds)
        : currentFiles;
    });
  }

  function removeFile(fileId) {
    if (isUploading) return;

    setQueuedFiles((currentFiles) =>
      currentFiles.filter((item) => item.id !== fileId),
    );
    setUploadSummary(null);
  }

  function clearUploadedFiles() {
    if (isUploading) return;

    setQueuedFiles((currentFiles) =>
      currentFiles.filter((item) => item.status !== "uploaded"),
    );
    setUploadSummary(null);
  }

  /** Uploads the file (unless a previous attempt already did) and creates the material. */
  async function uploadItem(item) {
    const materialType = resolveMediaType(item);
    let uploaded = item.uploaded;

    if (!uploaded) {
      updateQueuedFile(item.id, { status: "uploading", progress: 0, error: "" });
      uploaded = await uploadTrainingMedia(item.file, {
        folder: `training/${item.positionIds[0]}/${materialType}`,
        onProgress: (progress) => updateQueuedFile(item.id, { progress }),
      });
      updateQueuedFile(item.id, { uploaded, progress: 1 });
    }

    updateQueuedFile(item.id, { status: "creating", error: "" });

    const material = await createTrainingMaterial({
      positionIds: item.positionIds,
      type: materialType,
      isRequired,
      isPrintable:
        isPrintable && uploaded.mimeType?.toLowerCase() === "application/pdf",
      notifyUsers: shouldNotify,
      title: item.title.trim() || getFileBaseName(item.file.name),
      description: "",
      originalName: uploaded.originalName,
      mimeType: uploaded.mimeType,
      sizeBytes: uploaded.size,
      bucket: uploaded.bucket,
      objectKey: uploaded.objectKey,
    });

    updateQueuedFile(item.id, {
      status: "uploaded",
      materialId: material.id,
      progress: 1,
    });
  }

  async function handleUpload() {
    const pendingItems = getPendingItems(queuedFiles);

    if (pendingItems.length === 0) {
      setErrorMessage("请先选择至少一个文件。");
      return;
    }

    setShowValidation(true);
    const missingPositions = getItemsMissingPositions(queuedFiles);

    if (missingPositions.length > 0) {
      setErrorMessage(
        `还有 ${missingPositions.length} 份资料没有选择岗位，请为每份资料至少勾选一个岗位。`,
      );
      return;
    }

    setIsUploading(true);
    setErrorMessage("");
    setUploadSummary(null);

    let uploadedCount = 0;
    let failedCount = 0;

    for (const item of pendingItems) {
      try {
        await uploadItem(item);
        uploadedCount += 1;
      } catch (error) {
        failedCount += 1;
        updateQueuedFile(item.id, {
          status: "failed",
          error: error.message || "上传失败，请检查后端和 MinIO 是否运行。",
        });
      }
    }

    setIsUploading(false);
    setUploadSummary({ uploadedCount, failedCount });
    if (failedCount > 0) {
      setErrorMessage(`${failedCount} 份资料上传失败，已保留在列表中，可直接再次提交重试。`);
    }
  }

  return (
    <TrainingLayout pageCopy={UPLOAD_PAGE_COPY}>
      {({ t, styles }) => (
        <>
          {isLoading ? (
            <section className={styles.materialEmpty}>正在确认权限...</section>
          ) : !canCreateMaterial ? (
            <section className={styles.uploadMessageError}>
              无权限上传培训资料。请联系管理员分配 training-admin 角色。
            </section>
          ) : (
            <TrainingUploadWorkspace
              isRequired={isRequired}
              isPrintable={isPrintable}
              shouldNotify={shouldNotify}
              isUploading={isUploading}
              showValidation={showValidation}
              pendingFileCount={pendingFileCount}
              positionOptions={positionOptions}
              positionsError={positionsError}
              queuedFiles={queuedFiles}
              onAddFiles={addFiles}
              onClearUploadedFiles={clearUploadedFiles}
              onItemChange={updateQueuedFile}
              onTogglePosition={togglePosition}
              onApplyPositionsToAll={applyPositionsFrom}
              onRemoveFile={removeFile}
              onRequiredChange={setIsRequired}
              onPrintableChange={setIsPrintable}
              onNotifyChange={setShouldNotify}
              onUpload={handleUpload}
              pageStyles={styles}
              t={t}
            />
          )}

          {canCreateMaterial && errorMessage ? (
            <section className={styles.uploadMessageError}>{errorMessage}</section>
          ) : null}

          {canCreateMaterial && uploadSummary ? (
            <section className={styles.uploadResult}>
              <div>
                <span className={styles.uploadResultLabel}>已创建</span>
                <strong>{uploadSummary.uploadedCount} 份培训资料</strong>
              </div>
              <div>
                <span className={styles.uploadResultLabel}>状态</span>
                <strong>
                  {uploadSummary.failedCount > 0
                    ? `${uploadSummary.failedCount} 份需要重试`
                    : "全部已加入资料库"}
                </strong>
              </div>
            </section>
          ) : null}
        </>
      )}
    </TrainingLayout>
  );
}
