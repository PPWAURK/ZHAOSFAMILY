import Link from "next/link";
import type { GenerationJob } from "@zhao/types";

import type { ExamBankCopy } from "../constants/exam-bank-copy";
import type { ExamUiLanguage } from "../constants/exam-languages";
import styles from "../exams.module.css";
import { formatDateTime } from "../utils/examFormat";
import ui from "./GenerationJobs.module.css";
import StatusBadge from "./StatusBadge";

/** Statuses of a job that is still running (pollable, cancelable). */
export const ACTIVE_JOB_STATUSES = new Set([
  "PLANNED",
  "SUBMITTING",
  "BATCH_RUNNING",
  "INGESTING",
  "CANCELING",
]);

function progressPercent(job: GenerationJob): number {
  return job.requestedCount
    ? Math.min(100, Math.round((job.keptCount / job.requestedCount) * 100))
    : 0;
}

export default function GenerationJobsTable({
  copy,
  lang,
  jobs,
  onCancel,
}: {
  copy: ExamBankCopy;
  lang: ExamUiLanguage;
  jobs: GenerationJob[];
  onCancel: (id: number) => void;
}) {
  const columns = copy.generation.columns;
  return (
    <ul className={ui.jobs}>
      {jobs.map((job) => {
        const percent = progressPercent(job);
        return (
          <li key={job.id} className={ui.job}>
            <div>
              <div className={ui.jobHead}>
                <span className={ui.jobId}>#{job.id}</span>
                <StatusBadge status={job.status} label={copy.jobStatuses[job.status]} />
                <span className={ui.jobMode}>{copy.generation.modes[job.mode] ?? job.mode}</span>
                <span className={ui.jobSub}>
                  {copy.generation.round(job.round)} · {formatDateTime(job.createdAt, lang)}
                </span>
              </div>
              <div className={ui.progress}>
                <div className={ui.progressTrack} aria-label={`${columns.progress} ${percent}%`}>
                  <div className={ui.progressFill} style={{ width: `${percent}%` }} />
                </div>
                <span className={ui.progressText}>
                  {job.keptCount} / {job.requestedCount} · {percent}%
                </span>
              </div>
              <ul className={ui.stats}>
                <li>
                  {columns.kept}
                  <b>{job.keptCount}</b>
                </li>
                <li className={job.draftCount > 0 ? ui.statAlert : undefined}>
                  {columns.drafts}
                  <b>{job.draftCount}</b>
                </li>
                <li>
                  {columns.duplicates}
                  <b>{job.duplicateCount}</b>
                </li>
                <li>
                  {columns.invalid}
                  <b>{job.invalidCount}</b>
                </li>
              </ul>
              {job.errorCode ? <p className={ui.jobError}>{job.errorCode}</p> : null}
            </div>
            <div className={ui.jobActions}>
              {job.draftCount > 0 ? (
                <Link
                  className={styles.buttonPrimary}
                  href={`/dashboard/exam-bank/review?jobId=${job.id}`}
                >
                  {copy.generation.reviewDrafts}
                </Link>
              ) : null}
              {ACTIVE_JOB_STATUSES.has(job.status) && job.status !== "CANCELING" ? (
                <button
                  type="button"
                  className={styles.buttonDanger}
                  onClick={() => onCancel(job.id)}
                >
                  {copy.generation.cancelJob}
                </button>
              ) : null}
            </div>
          </li>
        );
      })}
    </ul>
  );
}
