import type { ExamQuestion, ExamReviewAction } from "@zhao/types";

import type { ExamBankCopy } from "../constants/exam-bank-copy";
import shared from "../exams.module.css";
import styles from "./ReviewQuestionCard.module.css";
import StatusBadge from "./StatusBadge";

type ReviewQuestionCardProps = {
  question: ExamQuestion;
  copy: ExamBankCopy;
  isSelected: boolean;
  isFocused: boolean;
  onToggleSelect: () => void;
  onReview: (action: ExamReviewAction) => void;
  onEdit: () => void;
};

function optionKeyLabel(key: string): string {
  if (key === "true") return "✓";
  if (key === "false") return "✗";
  return key;
}

/** Admin view of one question: both languages, correct options highlighted in green. */
export default function ReviewQuestionCard({
  question,
  copy,
  isSelected,
  isFocused,
  onToggleSelect,
  onReview,
  onEdit,
}: ReviewQuestionCardProps) {
  const correct = new Set(question.correctKeys);
  const category = question.category
    ? `${question.category.nameZh} / ${question.category.nameFr}`
    : null;
  const cardClass = [
    styles.card,
    isSelected ? styles.selected : "",
    isFocused ? styles.focused : "",
  ].join(" ");

  return (
    <article className={cardClass} data-question-id={question.id}>
      <header className={styles.header}>
        <label className={styles.id}>
          <input
            type="checkbox"
            checked={isSelected}
            onChange={onToggleSelect}
            aria-label={`#${question.id}`}
          />
          #{question.id}
        </label>
        <StatusBadge status={question.status} label={copy.questionStatuses[question.status]} />
        <span className={styles.tag}>{copy.types[question.type]}</span>
        <span className={styles.tag}>{copy.difficulties[question.difficulty]}</span>
        {category ? <span className={styles.tag}>{category}</span> : null}
        {question.sourceMaterial ? (
          <span className={styles.source} title={question.sourceMaterial.title}>
            {copy.review.source}: {question.sourceMaterial.title}
          </span>
        ) : null}
      </header>

      <div className={styles.body}>
        {question.knowledgePoint ? (
          <span className={styles.knowledge}>
            {copy.review.knowledgePoint}: {question.knowledgePoint}
          </span>
        ) : null}
        <p className={styles.prompt}>{question.promptZh}</p>
        <p className={styles.promptFr}>{question.promptFr}</p>

        <ul className={styles.options}>
          {question.options.map((option) => (
            <li
              key={option.key}
              className={correct.has(option.key) ? styles.optionCorrect : styles.option}
            >
              <span className={styles.key}>{optionKeyLabel(option.key)}</span>
              <span className={styles.optionText}>
                <span>{option.zh}</span>
                <span className={styles.optionFr}>{option.fr}</span>
              </span>
            </li>
          ))}
        </ul>

        <div className={styles.notes}>
          {question.explanationZh || question.explanationFr ? (
            <div className={styles.note}>
              <span className={styles.noteTitle}>{copy.review.explanation}</span>
              {question.explanationZh}
              {question.explanationFr ? (
                <span className={styles.optionFr}>
                  <br />
                  {question.explanationFr}
                </span>
              ) : null}
            </div>
          ) : null}
          {question.evidence ? (
            <div className={styles.note}>
              <span className={styles.noteTitle}>{copy.review.evidence}</span>« {question.evidence}{" "}
              »
            </div>
          ) : null}
        </div>
        {question.rejectReason ? <p className={styles.reject}>{question.rejectReason}</p> : null}
      </div>

      <footer className={styles.footer}>
        <button type="button" className={shared.button} onClick={onEdit}>
          {copy.edit}
        </button>
        {question.status !== "ARCHIVED" ? (
          <button type="button" className={shared.button} onClick={() => onReview("archive")}>
            {copy.review.archive}
          </button>
        ) : null}
        {question.status !== "REJECTED" ? (
          <button type="button" className={shared.buttonDanger} onClick={() => onReview("reject")}>
            {copy.review.reject}
          </button>
        ) : null}
        {question.status !== "APPROVED" ? (
          <button
            type="button"
            className={shared.buttonPrimary}
            onClick={() => onReview("approve")}
          >
            {copy.review.approve}
          </button>
        ) : null}
      </footer>
    </article>
  );
}
