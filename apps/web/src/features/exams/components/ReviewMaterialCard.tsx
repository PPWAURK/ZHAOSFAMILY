"use client";

import { useState } from "react";
import type { ExamReviewMaterial } from "@zhao/types";

import { describeExamError } from "../constants/exam-errors-copy";
import type { ExamUiLanguage } from "../constants/exam-languages";
import type { ExamReviewCopy } from "../constants/exam-review-copy";
import styles from "../exams.module.css";
import { useConfirmAction } from "../hooks/useConfirmAction";
import { deleteReviewMaterial, updateReviewMaterial } from "../services/reviewMaterialsApi";
import { formatBytes, formatDateTime } from "../utils/examFormat";
import ui from "./ReviewMaterials.module.css";

type ReviewMaterialCardProps = {
  material: ExamReviewMaterial;
  copy: ExamReviewCopy;
  lang: ExamUiLanguage;
  canManage: boolean;
  onOpen: () => void;
  onChanged: () => void;
};

export default function ReviewMaterialCard({
  material,
  copy,
  lang,
  canManage,
  onOpen,
  onChanged,
}: ReviewMaterialCardProps) {
  const confirm = useConfirmAction();
  const [isEditing, setIsEditing] = useState(false);
  const [title, setTitle] = useState(material.title);
  const [description, setDescription] = useState(material.description ?? "");
  const [isBusy, setIsBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const run = async (action: () => Promise<unknown>) => {
    setIsBusy(true);
    setError(null);
    try {
      await action();
      setIsEditing(false);
      onChanged();
    } catch (reason) {
      setError(describeExamError(reason, lang));
    } finally {
      setIsBusy(false);
    }
  };

  const save = () =>
    run(() =>
      updateReviewMaterial(material.id, {
        title: title.trim(),
        description: description.trim() || null,
      }),
    );

  const remove = async () => {
    const isConfirmed = await confirm({
      message: copy.removeConfirm(material.title),
      tone: "danger",
    });
    if (isConfirmed) await run(() => deleteReviewMaterial(material.id));
  };

  return (
    <article className={styles.card}>
      {isEditing ? (
        <div className={ui.editFields}>
          <label className={styles.field}>
            {copy.upload.fieldTitle}
            <input value={title} maxLength={200} onChange={(e) => setTitle(e.target.value)} />
          </label>
          <label className={styles.field}>
            {copy.upload.fieldDescription}
            <input
              value={description}
              maxLength={1000}
              onChange={(e) => setDescription(e.target.value)}
            />
          </label>
        </div>
      ) : (
        <>
          <h2>{material.title}</h2>
          {material.description ? <p className={styles.muted}>{material.description}</p> : null}
        </>
      )}
      <div className={styles.meta}>
        <span>PDF · {formatBytes(material.sizeBytes)}</span>
        <span>{copy.uploadedAt(formatDateTime(material.createdAt, lang))}</span>
      </div>
      {error ? <p className={styles.error}>{error}</p> : null}
      <div className={ui.actions}>
        {isEditing ? (
          <>
            <button
              type="button"
              className={styles.buttonPrimary}
              disabled={isBusy || !title.trim()}
              onClick={() => void save()}
            >
              {copy.save}
            </button>
            <button type="button" className={styles.button} onClick={() => setIsEditing(false)}>
              {copy.cancel}
            </button>
          </>
        ) : (
          <button type="button" className={styles.buttonPrimary} onClick={onOpen}>
            {copy.open}
          </button>
        )}
        {canManage && !isEditing ? (
          <>
            <button type="button" className={styles.button} onClick={() => setIsEditing(true)}>
              {copy.edit}
            </button>
            <button
              type="button"
              className={styles.buttonDanger}
              disabled={isBusy}
              onClick={() => void remove()}
            >
              {copy.remove}
            </button>
          </>
        ) : null}
      </div>
    </article>
  );
}
