"use client";

import { useState } from "react";

import type { ExamBankCopy } from "../constants/exam-bank-copy";
import styles from "../exams.module.css";
import { useAsyncData } from "../hooks/useAsyncData";
import { fetchKnowledgeChunks } from "../services/knowledgeBaseApi";
import ui from "./KnowledgeModal.module.css";
import Pagination from "./Pagination";

const PAGE_SIZE = 10;

type ChunkPreviewModalProps = {
  materialId: number;
  title: string;
  copy: ExamBankCopy;
  onClose: () => void;
};

export default function ChunkPreviewModal({
  materialId,
  title,
  copy,
  onClose,
}: ChunkPreviewModalProps) {
  const [page, setPage] = useState(1);
  const chunks = useAsyncData(
    () => fetchKnowledgeChunks(materialId, page, PAGE_SIZE),
    [materialId, page],
  );

  return (
    <div
      className={styles.backdrop}
      role="dialog"
      aria-modal="true"
      aria-label={copy.knowledge.chunkTitle}
    >
      <div className={styles.modal}>
        <div className={ui.modalHead}>
          <div>
            <h2>{copy.knowledge.chunkTitle}</h2>
            <p className={ui.modalSub}>{title}</p>
          </div>
          <button type="button" className={ui.closeX} aria-label={copy.close} onClick={onClose}>
            ×
          </button>
        </div>
        {chunks.isLoading ? <p className={styles.muted}>{copy.loading}</p> : null}
        {chunks.error ? <p className={styles.error}>{copy.loadError}</p> : null}
        {chunks.data?.items.map((chunk) => (
          <article key={chunk.id} className={ui.chunk}>
            <div className={ui.chunkMeta}>
              <span>#{chunk.ordinal + 1}</span>
              <span>~{chunk.tokenEstimate} tokens</span>
            </div>
            <p className={ui.chunkText}>{chunk.content}</p>
          </article>
        ))}
        {chunks.data ? (
          <Pagination
            page={page}
            pageSize={PAGE_SIZE}
            total={chunks.data.total}
            labels={copy}
            onChange={setPage}
          />
        ) : null}
        <div className={ui.modalFooter}>
          <button type="button" className={styles.button} onClick={onClose}>
            {copy.close}
          </button>
        </div>
      </div>
    </div>
  );
}
