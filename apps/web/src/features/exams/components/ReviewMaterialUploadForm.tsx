"use client";

import { useState, type FormEvent } from "react";

import { Field, TextField } from "@/shared/ui";

import { describeExamError } from "../constants/exam-errors-copy";
import type { ExamUiLanguage } from "../constants/exam-languages";
import type { ExamReviewCopy } from "../constants/exam-review-copy";
import styles from "../exams.module.css";
import { uploadReviewMaterial } from "../services/reviewMaterialsApi";
import knowledgeUi from "./KnowledgeUi.module.css";
import ui from "./ReviewMaterials.module.css";

const ACCEPT = ".pdf,application/pdf";

type ReviewMaterialUploadFormProps = {
  copy: ExamReviewCopy;
  lang: ExamUiLanguage;
  onUploaded: () => void;
};

/** Examiners and question-bank admins upload one PDF at a time. */
export default function ReviewMaterialUploadForm({
  copy,
  lang,
  onUploaded,
}: ReviewMaterialUploadFormProps) {
  const [file, setFile] = useState<File | null>(null);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [isUploading, setIsUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!file) return;
    const form = event.currentTarget;
    setIsUploading(true);
    setError(null);
    try {
      await uploadReviewMaterial({
        file,
        title: title.trim() || undefined,
        description: description.trim() || undefined,
      });
      setFile(null);
      setTitle("");
      setDescription("");
      form.reset();
      onUploaded();
    } catch (reason) {
      setError(describeExamError(reason, lang));
    } finally {
      setIsUploading(false);
    }
  };

  return (
    <form
      className={`${knowledgeUi.card} ${ui.uploadSection}`}
      onSubmit={(event) => void submit(event)}
    >
      <h2 className={knowledgeUi.cardTitle}>{copy.upload.title}</h2>
      <p className={knowledgeUi.cardHint}>{copy.upload.hint}</p>
      <label className={knowledgeUi.dropzone}>
        <input
          type="file"
          accept={ACCEPT}
          required
          aria-label={copy.upload.fieldFile}
          onChange={(event) => setFile(event.target.files?.[0] ?? null)}
        />
        <span className={knowledgeUi.dropIcon} aria-hidden="true">
          +
        </span>
        <span className={knowledgeUi.dropMain}>
          {file ? copy.upload.selected(file.name) : copy.upload.dropMain}
        </span>
      </label>
      <div className={knowledgeUi.fields}>
        <Field label={copy.upload.fieldTitle}>
          <TextField value={title} maxLength={200} onChange={(e) => setTitle(e.target.value)} />
        </Field>
        <Field label={copy.upload.fieldDescription}>
          <TextField
            value={description}
            maxLength={1000}
            onChange={(e) => setDescription(e.target.value)}
          />
        </Field>
      </div>
      {error ? <p className={styles.error}>{error}</p> : null}
      <div className={knowledgeUi.formFooter}>
        <button type="submit" className={styles.buttonPrimary} disabled={isUploading || !file}>
          {isUploading ? copy.upload.submitting : copy.upload.submit}
        </button>
      </div>
    </form>
  );
}
