import type { ExamReviewAction } from "@zhao/types";

import type { ExamBankCopy } from "../constants/exam-bank-copy";
import shared from "../exams.module.css";
import styles from "./FilterToolbar.module.css";

type Props = {
  copy: ExamBankCopy;
  pageCount: number;
  selectedCount: number;
  total: number | null;
  isExporting: boolean;
  onSelectPage: (isChecked: boolean) => void;
  onReview: (action: ExamReviewAction) => void;
  onCreate: () => void;
  onExport: () => void;
};

/** Sticky bar above the question list: selection, bulk review, create and export. */
export default function ReviewBulkBar({
  copy,
  pageCount,
  selectedCount,
  total,
  isExporting,
  onSelectPage,
  onReview,
  onCreate,
  onExport,
}: Props) {
  const labels = copy.review;
  const hasSelection = selectedCount > 0;
  return (
    <div className={`${styles.bar} ${hasSelection ? styles.barActive : ""}`}>
      <div className={styles.group}>
        <label className={styles.selectAll}>
          <input
            type="checkbox"
            checked={pageCount > 0 && selectedCount === pageCount}
            onChange={(e) => onSelectPage(e.target.checked)}
          />
          {labels.selectPage}
        </label>
        <span className={styles.count}>
          <strong>{labels.selected(selectedCount)}</strong>
          {total !== null ? ` · ${total}` : ""}
        </span>
      </div>
      <div className={styles.group}>
        <button
          type="button"
          className={shared.buttonPrimary}
          disabled={!hasSelection}
          onClick={() => onReview("approve")}
        >
          {labels.approve}
        </button>
        <button
          type="button"
          className={shared.buttonDanger}
          disabled={!hasSelection}
          onClick={() => onReview("reject")}
        >
          {labels.reject}
        </button>
        <button
          type="button"
          className={shared.button}
          disabled={!hasSelection}
          onClick={() => onReview("archive")}
        >
          {labels.archive}
        </button>
        <span className={styles.divider} aria-hidden="true" />
        <button type="button" className={shared.button} onClick={onCreate}>
          {labels.newQuestion}
        </button>
        <button
          type="button"
          className={shared.button}
          disabled={isExporting || !total}
          onClick={onExport}
        >
          {isExporting ? labels.exporting : labels.exportCsv}
        </button>
      </div>
    </div>
  );
}
