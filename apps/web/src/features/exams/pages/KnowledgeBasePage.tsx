"use client";

import { useState } from "react";
import type { KnowledgeMaterial, UpdateKnowledgeMaterialInput } from "@zhao/types";

import ChunkPreviewModal from "../components/ChunkPreviewModal";
import ExamBankLayout from "../components/ExamBankLayout";
import CategoryManager from "../components/CategoryManager";
import KnowledgeUploadForm from "../components/KnowledgeUploadForm";
import MaterialEditorModal from "../components/MaterialEditorModal";
import MaterialCard from "../components/MaterialCard";
import cards from "../components/MaterialCard.module.css";
import ui from "../components/KnowledgeUi.module.css";
import type { ExamBankCopy } from "../constants/exam-bank-copy";
import { describeExamError } from "../constants/exam-errors-copy";
import type { ExamUiLanguage } from "../constants/exam-languages";
import { EXAM_MATERIAL_COPY } from "../constants/exam-material-copy";
import styles from "../exams.module.css";
import { useAsyncData } from "../hooks/useAsyncData";
import { useConfirmAction } from "../hooks/useConfirmAction";
import { useInterval } from "../hooks/useInterval";
import { fetchExamCategories } from "../services/examQuestionsApi";
import {
  deleteKnowledgeMaterial,
  fetchKnowledgeMaterials,
  reprocessKnowledgeMaterial,
  updateKnowledgeMaterial,
} from "../services/knowledgeBaseApi";

const POLL_MS = 10_000;
type MaterialStatus = KnowledgeMaterial["status"];
const SUMMARY_STATUSES: MaterialStatus[] = ["READY", "PROCESSING", "PENDING", "FAILED"];

function countBy(materials: readonly KnowledgeMaterial[], status: MaterialStatus): number {
  return materials.filter((m) => m.status === status).length;
}

function KnowledgeContent({ copy, lang }: { copy: ExamBankCopy; lang: ExamUiLanguage }) {
  const confirm = useConfirmAction();
  const labels = EXAM_MATERIAL_COPY[lang];
  const materials = useAsyncData(fetchKnowledgeMaterials, []);
  const categories = useAsyncData(fetchExamCategories, []);
  const [preview, setPreview] = useState<KnowledgeMaterial | null>(null);
  const [editing, setEditing] = useState<KnowledgeMaterial | null>(null);
  const [editorError, setEditorError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const isProcessing =
    materials.data?.some((m) => m.status === "PENDING" || m.status === "PROCESSING") ?? false;
  useInterval(materials.reload, isProcessing ? POLL_MS : null);

  const run = async (action: () => Promise<unknown>) => {
    setActionError(null);
    try {
      await action();
      materials.reload();
    } catch (reason) {
      setActionError(describeExamError(reason, lang));
    }
  };
  const remove = async (material: KnowledgeMaterial) => {
    if (await confirm({ message: `${material.title}: ${copy.confirmDelete}`, tone: "danger" })) {
      await run(() => deleteKnowledgeMaterial(material.id));
    }
  };
  const save = async (input: UpdateKnowledgeMaterialInput) => {
    if (!editing) return;
    setIsSaving(true);
    setEditorError(null);
    try {
      await updateKnowledgeMaterial(editing.id, input);
      setEditing(null);
      materials.reload();
    } catch (reason) {
      setEditorError(describeExamError(reason, lang));
    } finally {
      setIsSaving(false);
    }
  };

  const list = materials.data ?? [];

  return (
    <>
      {list.length ? (
        <div className={ui.summary}>
          <div className={ui.summaryItem}>
            {copy.knowledge.total}
            <strong>{list.length}</strong>
          </div>
          {SUMMARY_STATUSES.filter((status) => countBy(list, status) > 0).map((status) => (
            <div key={status} className={ui.summaryItem}>
              {copy.materialStatuses[status]}
              <strong>{countBy(list, status)}</strong>
            </div>
          ))}
        </div>
      ) : null}
      <div className={ui.topRow}>
        <KnowledgeUploadForm
          copy={copy}
          lang={lang}
          categories={categories.data ?? []}
          noCategoryLabel={labels.editor.noCategory}
          onUploaded={materials.reload}
        />
        <CategoryManager
          categories={categories.data ?? []}
          copy={copy}
          lang={lang}
          onChanged={categories.reload}
        />
      </div>
      <div className={ui.listHeader}>
        <h2 className={ui.listTitle}>{copy.knowledge.columns.title}</h2>
        {list.length ? <span className={styles.muted}>{list.length}</span> : null}
      </div>
      {actionError ? <p className={styles.error}>{actionError}</p> : null}
      {materials.isLoading && !materials.data ? (
        <p className={styles.muted}>{copy.loading}</p>
      ) : null}
      {materials.error ? <p className={styles.error}>{copy.loadError}</p> : null}
      {materials.data?.length === 0 ? <p className={styles.muted}>{copy.empty}</p> : null}
      {list.length ? (
        <ul className={cards.materials}>
          {list.map((material) => (
            <MaterialCard
              key={material.id}
              material={material}
              categories={categories.data ?? []}
              copy={copy}
              labels={labels}
              lang={lang}
              onPreview={() => setPreview(material)}
              onEdit={() => {
                setEditorError(null);
                setEditing(material);
              }}
              onReprocess={() => void run(() => reprocessKnowledgeMaterial(material.id))}
              onDelete={() => void remove(material)}
            />
          ))}
        </ul>
      ) : null}
      {preview ? (
        <ChunkPreviewModal
          materialId={preview.id}
          title={preview.title}
          copy={copy}
          onClose={() => setPreview(null)}
        />
      ) : null}
      {editing ? (
        <MaterialEditorModal
          material={editing}
          categories={categories.data ?? []}
          copy={copy}
          labels={labels}
          error={editorError}
          isSaving={isSaving}
          onSave={(input) => void save(input)}
          onClose={() => setEditing(null)}
        />
      ) : null}
    </>
  );
}

export default function KnowledgeBasePage() {
  return (
    <ExamBankLayout active="knowledge" subtitle={(copy) => copy.knowledge.subtitle}>
      {({ copy, lang }) => <KnowledgeContent copy={copy} lang={lang} />}
    </ExamBankLayout>
  );
}
