import type { ExamBankCopy } from "../constants/exam-bank-copy";
import styles from "../exams.module.css";
import { useAsyncData } from "../hooks/useAsyncData";
import { fetchExamQuestionStatistics } from "../services/examResultsApi";
import stats from "./TemplateQuestionStats.module.css";

const LOW_RATE = 50;
const MID_RATE = 75;
const SHOWN_ROWS = 20;

const rateClass = (rate: number) =>
  rate < LOW_RATE ? stats.low : rate < MID_RATE ? stats.mid : stats.high;

/** The first questions of a paper by correct rate, each with its rate bar. */
export default function TemplateQuestionStats({
  templateId,
  title,
  copy,
}: {
  templateId: number;
  title: string;
  copy: ExamBankCopy;
}) {
  const data = useAsyncData(() => fetchExamQuestionStatistics(templateId), [templateId]);
  return (
    <section className={stats.panel}>
      <h2 className={stats.title}>
        {copy.templates.stats}
        <span>{title}</span>
      </h2>
      {data.isLoading ? <p className={styles.muted}>{copy.loading}</p> : null}
      {!data.isLoading && !data.data?.length ? <p className={styles.muted}>{copy.empty}</p> : null}
      {data.data?.length ? (
        <ol className={stats.list}>
          {data.data.slice(0, SHOWN_ROWS).map((row) => (
            <li key={row.questionId} className={stats.row}>
              <div className={stats.prompt}>
                <span>{row.promptZh}</span>
                <span className={stats.secondary}>{row.promptFr}</span>
              </div>
              <div className={stats.rate}>
                <div className={stats.track}>
                  <span
                    className={rateClass(row.correctRate)}
                    style={{ width: `${row.correctRate}%` }}
                  />
                </div>
                <strong>{row.correctRate}%</strong>
                <span className={stats.secondary}>
                  {row.correctCount}/{row.answeredCount}
                </span>
              </div>
            </li>
          ))}
        </ol>
      ) : null}
    </section>
  );
}
