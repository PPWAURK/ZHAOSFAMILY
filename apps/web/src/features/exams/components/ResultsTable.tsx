import Link from "next/link";
import type { ExamResultRow } from "@zhao/types";

import type { ExamBankCopy } from "../constants/exam-bank-copy";
import type { ExamUiLanguage } from "../constants/exam-languages";
import { formatDateTime, formatDuration } from "../utils/examFormat";
import styles from "./ResultsTable.module.css";
import StatusBadge from "./StatusBadge";

type Props = {
  copy: ExamBankCopy;
  lang: ExamUiLanguage;
  rows: readonly ExamResultRow[];
};

const MAX_SCORE = 100;

function ResultBadge({ row, copy }: { row: ExamResultRow; copy: ExamBankCopy }) {
  const label = row.passed ? copy.results.pass : copy.results.fail;
  return (
    <StatusBadge
      tone={row.passed ? "ok" : "bad"}
      label={row.status === "EXPIRED" ? `${label} · ${copy.results.expired}` : label}
    />
  );
}

function ScoreCell({ row }: { row: ExamResultRow }) {
  const width = Math.max(0, Math.min(MAX_SCORE, row.score ?? 0));
  return (
    <div className={styles.score}>
      <div className={styles.scoreLine}>
        <span className={styles.scoreValue}>{row.score ?? "—"}</span>
        <span className={styles.sub}>
          {row.correctCount ?? 0}/{row.totalCount}
        </span>
      </div>
      <div className={styles.scoreTrack} aria-hidden="true">
        <div
          className={row.passed ? styles.scoreFillOk : styles.scoreFillBad}
          style={{ width: `${width}%` }}
        />
      </div>
    </div>
  );
}

/** Results list: person, store, exam, score bar, verdict, timing and a link to the paper. */
export default function ResultsTable({ copy, lang, rows }: Props) {
  const labels = copy.results;
  const title = (row: ExamResultRow) => (lang === "zh" ? row.titleZh : row.titleFr);
  return (
    <div className={styles.wrap}>
      <table className={styles.table}>
        <thead>
          <tr>
            {Object.values(labels.columns).map((label, index) => (
              <th key={`${label}-${index}`}>{label}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.id}>
              <td>
                <div className={styles.person}>
                  <span className={styles.avatar} aria-hidden="true">
                    {row.user.name.trim().charAt(0).toUpperCase() || "?"}
                  </span>
                  <span>
                    <span className={styles.name}>{row.user.name}</span>
                    <span className={styles.sub}>{row.user.email}</span>
                  </span>
                </div>
              </td>
              <td>{row.restaurant.name}</td>
              <td>{title(row)}</td>
              <td>
                <ScoreCell row={row} />
              </td>
              <td>
                <ResultBadge row={row} copy={copy} />
              </td>
              <td className={styles.mono}>{formatDateTime(row.submittedAt, lang)}</td>
              <td className={styles.mono}>{formatDuration(row.durationSeconds)}</td>
              <td>
                <Link
                  className={styles.detail}
                  href={`/dashboard/exam-bank/results/detail?attemptId=${row.id}`}
                >
                  {labels.detail} →
                </Link>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
