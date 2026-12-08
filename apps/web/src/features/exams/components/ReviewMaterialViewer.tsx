"use client";

import { useEffect } from "react";
import type { ExamReviewMaterial } from "@zhao/types";

import PdfCanvasViewer from "@/shared/components/PdfCanvasViewer";

import type { ExamReviewCopy } from "../constants/exam-review-copy";
import styles from "../exams.module.css";
import { useAsyncData } from "../hooks/useAsyncData";
import { fetchReviewMaterialViewUrl } from "../services/reviewMaterialsApi";
import ui from "./ReviewMaterials.module.css";

type ReviewMaterialViewerProps = {
  material: ExamReviewMaterial;
  copy: ExamReviewCopy;
  onClose: () => void;
};

/** Online-only reader: the PDF is drawn on canvases, with no download link. */
export default function ReviewMaterialViewer({
  material,
  copy,
  onClose,
}: ReviewMaterialViewerProps) {
  const viewUrl = useAsyncData(() => fetchReviewMaterialViewUrl(material.id), [material.id]);

  useEffect(() => {
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [onClose]);

  return (
    <div className={ui.viewerOverlay} role="dialog" aria-modal="true" aria-label={material.title}>
      <div className={ui.viewerPanel} onContextMenu={(event) => event.preventDefault()}>
        <header className={ui.viewerHeader}>
          <h2>{material.title}</h2>
          <button type="button" className={styles.button} onClick={onClose}>
            {copy.close}
          </button>
        </header>
        {viewUrl.isLoading ? <p className={styles.muted}>{copy.viewerLoading}</p> : null}
        {viewUrl.error ? <p className={styles.error}>{copy.viewerError}</p> : null}
        {viewUrl.data ? (
          <PdfCanvasViewer
            className={ui.pdfViewer}
            errorClassName={ui.pdfViewerError}
            loadingClassName={ui.pdfViewerLoading}
            pagesClassName={ui.pdfViewerPages}
            source={viewUrl.data.url}
            title={material.title}
          />
        ) : null}
      </div>
    </div>
  );
}
