import type { ExamCategory, KnowledgeMaterial } from "@zhao/types";

import type { ExamBankCopy } from "../constants/exam-bank-copy";
import type { ExamUiLanguage } from "../constants/exam-languages";
import type { ExamMaterialCopy } from "../constants/exam-material-copy";
import styles from "../exams.module.css";
import { formatDifficultyCounts, sumCounts } from "../utils/difficultyTargets";
import { categoryName, formatBytes, formatDateTime } from "../utils/examFormat";
import ui from "./MaterialCard.module.css";
import StatusBadge from "./StatusBadge";

const TONE_CLASS: Record<KnowledgeMaterial["status"], string> = {
  READY: ui.materialReady,
  PENDING: ui.materialBusy,
  PROCESSING: ui.materialBusy,
  FAILED: ui.materialFailed,
};

function statusDetail(material: KnowledgeMaterial, copy: ExamBankCopy): string | null {
  if (material.status !== "FAILED") return null;
  return material.errorCode === "KB_MATERIAL_NO_TEXT"
    ? copy.knowledge.noText
    : copy.knowledge.failed;
}

type MaterialCardProps = {
  material: KnowledgeMaterial;
  categories: readonly ExamCategory[];
  copy: ExamBankCopy;
  labels: ExamMaterialCopy;
  lang: ExamUiLanguage;
  onPreview: () => void;
  onEdit: () => void;
  onReprocess: () => void;
  onDelete: () => void;
};

/** One knowledge material: title, status, key facts and its actions. */
export default function MaterialCard({
  material,
  categories,
  copy,
  labels,
  lang,
  ...on
}: MaterialCardProps) {
  const detail = statusDetail(material, copy);
  const columns = copy.knowledge.columns;
  const isReady = material.status === "READY";
  return (
    <li className={`${ui.material} ${TONE_CLASS[material.status] ?? ""}`}>
      <div>
        <div className={ui.materialHead}>
          <span className={ui.materialTitle}>{material.title}</span>
          <StatusBadge status={material.status} label={copy.materialStatuses[material.status]} />
          <span className={ui.categoryTag}>
            {categoryName(material.categoryId, categories, labels.editor.noCategory)}
          </span>
        </div>
        <div className={ui.materialSub}>
          {material.originalName} · {formatDateTime(material.createdAt, lang)}
        </div>
        <ul className={ui.facts}>
          <li>
            {columns.targets}
            <b>
              {material.targets
                ? `${formatDifficultyCounts(material.targets)} · ${labels.targets.sum(sumCounts(material.targets))}`
                : labels.targets.none}
            </b>
          </li>
          <li>
            {columns.chunks}
            <b>{material.chunkCount}</b>
          </li>
          <li>
            {columns.language}
            <b>{material.language ?? "—"}</b>
          </li>
          <li>
            {columns.size}
            <b>{formatBytes(material.sizeBytes)}</b>
          </li>
        </ul>
        {detail ? <p className={ui.failure}>{detail}</p> : null}
      </div>
      <div className={ui.materialActions}>
        {isReady ? (
          <button type="button" className={styles.button} onClick={on.onPreview}>
            {copy.knowledge.preview}
          </button>
        ) : null}
        <button type="button" className={styles.button} onClick={on.onEdit}>
          {copy.edit}
        </button>
        {isReady || material.status === "FAILED" ? (
          <button type="button" className={styles.button} onClick={on.onReprocess}>
            {copy.knowledge.reprocess}
          </button>
        ) : null}
        <button type="button" className={styles.buttonDanger} onClick={on.onDelete}>
          {copy.delete}
        </button>
      </div>
    </li>
  );
}
