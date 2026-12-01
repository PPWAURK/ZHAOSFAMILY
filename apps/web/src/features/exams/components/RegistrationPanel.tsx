"use client";

import { useState } from "react";
import type { ExamSessionDetail, ExamSessionRegistration } from "@zhao/types";

import { describeExamError } from "../constants/exam-errors-copy";
import type { ExamUiLanguage } from "../constants/exam-languages";
import type { ExamSessionCopy } from "../constants/exam-session-copy";
import styles from "../exams.module.css";
import { removeRegistration } from "../services/examSessionsApi";
import CandidatePicker from "./CandidatePicker";
import roster from "./Roster.module.css";
import StatusBadge from "./StatusBadge";

const TONE = {
  NOT_STARTED: "neutral",
  IN_PROGRESS: "warn",
  SUBMITTED: "ok",
  ABSENT: "neutral",
} as const;

const STATUSES = ["NOT_STARTED", "IN_PROGRESS", "SUBMITTED", "ABSENT"] as const;

type RegistrationPanelProps = {
  session: ExamSessionDetail;
  registrations: readonly ExamSessionRegistration[];
  copy: ExamSessionCopy;
  lang: ExamUiLanguage;
  onChanged: () => void;
};

/** The roster of an examiner's session: who is registered, and who still has to show up. */
export default function RegistrationPanel({
  session,
  registrations,
  copy,
  lang,
  onChanged,
}: RegistrationPanelProps) {
  const text = copy.registration;
  const [error, setError] = useState<string | null>(null);
  const isClosed = session.status === "CLOSED";

  const remove = async (userId: number) => {
    setError(null);
    try {
      await removeRegistration(session.id, userId);
      onChanged();
    } catch (reason) {
      setError(describeExamError(reason, lang));
    }
  };

  const counts = STATUSES.map((status) => ({
    status,
    count: registrations.filter((r) => r.status === status).length,
  })).filter((entry) => entry.count > 0);

  return (
    <section className={roster.card}>
      <header className={roster.head}>
        <h2>
          {text.title}
          <span>{text.registeredCount(registrations.length)}</span>
        </h2>
        {counts.length ? (
          <div className={roster.counts}>
            {counts.map(({ status, count }) => (
              <span key={status} className={roster.count}>
                {text.statuses[status]} <b>{count}</b>
              </span>
            ))}
          </div>
        ) : null}
      </header>
      {session.requireRegistration ? null : <p className={roster.notice}>{text.notNeeded}</p>}
      {registrations.length === 0 ? <p className={roster.empty}>{text.empty}</p> : null}
      {registrations.length ? (
        <div className={roster.tableWrap}>
          <table className={styles.table}>
            <thead>
              <tr>
                {Object.values(text.columns).map((label, index) => (
                  <th key={`${label}-${index}`}>{label}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {registrations.map((r) => (
                <tr key={r.userId}>
                  <td>
                    <strong>{r.name}</strong>
                  </td>
                  <td>{r.restaurant.name}</td>
                  <td className={roster.position}>{r.jobRole ?? "—"}</td>
                  <td>
                    <StatusBadge tone={TONE[r.status]} label={text.statuses[r.status]} />
                  </td>
                  <td>
                    {r.status === "NOT_STARTED" || r.status === "ABSENT" ? (
                      <button
                        type="button"
                        className={styles.button}
                        disabled={isClosed}
                        onClick={() => void remove(r.userId)}
                      >
                        {text.remove}
                      </button>
                    ) : null}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}
      {error ? <p className={styles.error}>{error}</p> : null}
      {isClosed ? null : (
        <CandidatePicker sessionId={session.id} copy={copy} lang={lang} onAdded={onChanged} />
      )}
    </section>
  );
}
