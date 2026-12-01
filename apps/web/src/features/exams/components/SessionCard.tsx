import Link from "next/link";
import type { ExamSession } from "@zhao/types";

import type { ExamUiLanguage } from "../constants/exam-languages";
import type { ExamSessionCopy } from "../constants/exam-session-copy";
import ui from "./Sessions.module.css";

type SessionCardProps = {
  session: ExamSession;
  copy: ExamSessionCopy;
  lang: ExamUiLanguage;
  windowText: string;
};

/** Status pill shared by the session list and the detail page. */
export function SessionStatus({
  status,
  copy,
}: {
  status: ExamSession["status"];
  copy: ExamSessionCopy;
}) {
  return (
    <span className={`${ui.status} ${ui[`status_${status}`]}`}>
      <i aria-hidden="true" />
      {copy.statuses[status]}
    </span>
  );
}

/** One session in the examiner's list: code, status, exam and how many have submitted. */
export default function SessionCard({ session, copy, lang, windowText }: SessionCardProps) {
  const joined = session.participantCount;
  const percent = joined ? Math.round((session.submittedCount / joined) * 100) : 0;
  return (
    <Link
      className={ui.sessionCard}
      href={`/dashboard/exam-sessions/detail?sessionId=${session.id}`}
    >
      <div className={ui.cardTop}>
        <span className={`${ui.code} ${session.status === "CLOSED" ? ui.codeMuted : ""}`}>
          {session.code}
        </span>
        <SessionStatus status={session.status} copy={copy} />
      </div>
      <div className={ui.exam}>
        <strong>{lang === "zh" ? session.template.titleZh : session.template.titleFr}</strong>
        {session.label ? <span className={ui.small}>{session.label}</span> : null}
        <span className={ui.small}>{windowText}</span>
      </div>
      <div className={ui.progress}>
        <div className={ui.progressHead}>
          <span>{copy.columns.participants}</span>
          <b>
            {joined} / {session.submittedCount}
          </b>
        </div>
        <div className={ui.track} aria-hidden="true">
          <span style={{ width: `${percent}%` }} />
        </div>
      </div>
      <div className={ui.cardFoot}>
        <span>
          {copy.columns.examiner} · {session.examiner.name}
        </span>
        <span className={ui.enter}>{copy.manage} →</span>
      </div>
    </Link>
  );
}
