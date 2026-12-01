import type { ExamSessionDetail } from "@zhao/types";

import type { ExamUiLanguage } from "../constants/exam-languages";
import type { ExamSessionCopy } from "../constants/exam-session-copy";
import styles from "../exams.module.css";
import hero from "./SessionDetail.module.css";
import { SessionStatus } from "./SessionCard";

type SessionHeroProps = {
  session: ExamSessionDetail;
  copy: ExamSessionCopy;
  lang: ExamUiLanguage;
  windowText: string;
  isBusy: boolean;
  error: string | null;
  onOpen: () => void;
  onClose: () => void;
  onExport: () => void;
};

function codeHint(session: ExamSessionDetail, copy: ExamSessionCopy): string {
  if (session.status === "CLOSED") return copy.codeClosed;
  return session.status === "OPEN" ? copy.codeHint : copy.codeInactive;
}

/** The join code in large type, the session facts and the examiner's controls. */
export default function SessionHero({
  session,
  copy,
  lang,
  windowText,
  isBusy,
  error,
  onOpen,
  onClose,
  onExport,
}: SessionHeroProps) {
  const isOpen = session.status === "OPEN";
  return (
    <section className={hero.hero}>
      <div className={`${hero.codeBox} ${isOpen ? hero.codeBoxLive : ""}`}>
        <p className={hero.codeLabel}>{copy.codeLabel}</p>
        <p className={`${hero.code} ${isOpen ? "" : hero.codeOff}`}>{session.code}</p>
        <p className={hero.codeHint}>{codeHint(session, copy)}</p>
      </div>
      <div className={hero.info}>
        <div className={hero.infoTop}>
          <SessionStatus status={session.status} copy={copy} />
          {session.label ? <span className={styles.muted}>{session.label}</span> : null}
        </div>
        <h2 className={hero.examTitle}>
          {lang === "zh" ? session.template.titleZh : session.template.titleFr}
        </h2>
        <dl className={hero.facts}>
          <div>
            <dt>{copy.columns.window}</dt>
            <dd>{windowText}</dd>
          </div>
          <div>
            <dt>{copy.columns.examiner}</dt>
            <dd>{session.examiner.name}</dd>
          </div>
        </dl>
        <div className={hero.actions}>
          {session.status === "SCHEDULED" ? (
            <button
              type="button"
              className={styles.buttonPrimary}
              disabled={isBusy}
              onClick={onOpen}
            >
              {copy.open}
            </button>
          ) : null}
          {session.status !== "CLOSED" ? (
            <button
              type="button"
              className={styles.buttonDanger}
              disabled={isBusy}
              onClick={onClose}
            >
              {copy.close}
            </button>
          ) : null}
          <button
            type="button"
            className={styles.button}
            disabled={!session.participants.length}
            onClick={onExport}
          >
            {copy.exportCsv}
          </button>
          {session.status !== "CLOSED" ? (
            <span className={hero.refresh}>{copy.autoRefresh}</span>
          ) : null}
        </div>
        {error ? <p className={styles.error}>{error}</p> : null}
      </div>
    </section>
  );
}
