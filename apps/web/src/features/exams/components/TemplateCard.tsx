import type { ExamTemplate } from "@zhao/types";

import type { ExamBankCopy } from "../constants/exam-bank-copy";
import type { ExamUiLanguage } from "../constants/exam-languages";
import styles from "../exams.module.css";
import card from "./TemplateCard.module.css";

type TemplateCardProps = {
  template: ExamTemplate;
  copy: ExamBankCopy;
  lang: ExamUiLanguage;
  isStatsOpen: boolean;
  onEdit: () => void;
  onToggleActive: () => void;
  onToggleStats: () => void;
  onDelete: () => void;
};

const TYPE_KEYS = [
  ["single", "singleCount"],
  ["multiple", "multipleCount"],
  ["boolean", "booleanCount"],
] as const;

/** One exam paper: titles, chips, the key numbers and its actions. */
export default function TemplateCard({
  template,
  copy,
  lang,
  isStatsOpen,
  onEdit,
  onToggleActive,
  onToggleStats,
  onDelete,
}: TemplateCardProps) {
  const labels = copy.templates;
  const [primary, secondary] =
    lang === "fr" ? [template.titleFr, template.titleZh] : [template.titleZh, template.titleFr];
  const total = Math.max(1, template.questionCount);

  return (
    <article className={`${card.card} ${template.isActive ? card.active : ""}`}>
      <header className={card.head}>
        <div className={card.chips}>
          <span className={template.isActive ? card.chipOn : card.chipOff}>
            <i aria-hidden="true" />
            {template.isActive ? labels.active : labels.inactive}
          </span>
          {template.sectionCount > 1 ? (
            <span className={card.chip}>{labels.sectionCount(template.sectionCount)}</span>
          ) : null}
          {template.accessMode === "CODE" ? (
            <span className={card.chip}>{labels.accessModes.CODE}</span>
          ) : null}
        </div>
        <h3 className={card.title}>{primary}</h3>
        <p className={card.subtitle}>{secondary}</p>
      </header>

      <dl className={card.stats}>
        <div>
          <dt>{labels.columns.questions}</dt>
          <dd>{template.questionCount}</dd>
        </div>
        <div>
          <dt>{labels.columns.time}</dt>
          <dd>
            {template.timeLimitMinutes
              ? labels.minutes(template.timeLimitMinutes)
              : labels.unlimited}
          </dd>
        </div>
        <div>
          <dt>{labels.columns.pass}</dt>
          <dd>{template.passingScore}%</dd>
        </div>
        <div>
          <dt>{labels.columns.attempts}</dt>
          <dd>{template.attemptCount}</dd>
        </div>
      </dl>

      <div className={card.mix} aria-hidden="true">
        {TYPE_KEYS.map(([type, key]) => (
          <span
            key={type}
            className={card[`mix_${type}`]}
            style={{ width: `${(template[key] / total) * 100}%` }}
          />
        ))}
      </div>
      <ul className={card.legend}>
        {TYPE_KEYS.map(([type, key]) => (
          <li key={type}>
            <i className={card[`mix_${type}`]} aria-hidden="true" />
            {copy.types[type]} <b>{template[key]}</b>
          </li>
        ))}
      </ul>

      <footer className={card.actions}>
        <button type="button" className={styles.button} onClick={onEdit}>
          {copy.edit}
        </button>
        <button type="button" className={styles.button} onClick={onToggleActive}>
          {template.isActive ? labels.deactivate : labels.activate}
        </button>
        <button
          type="button"
          className={`${styles.button} ${isStatsOpen ? card.pressed : ""}`}
          aria-pressed={isStatsOpen}
          onClick={onToggleStats}
        >
          {labels.stats}
        </button>
        {template.attemptCount === 0 ? (
          <button type="button" className={`${styles.buttonDanger} ${card.end}`} onClick={onDelete}>
            {copy.delete}
          </button>
        ) : null}
      </footer>
    </article>
  );
}
