"use client";

import { useState, type FormEvent } from "react";

import type {
  GoogleReviewCategory,
  GoogleReviewHandlingStatus,
  GoogleReviewItem,
  UpdateGoogleReviewRequest,
} from "@zhao/types";

import { Button, Checkbox, Field, RadioGroup, TextArea, TextField } from "@/shared/ui";
import { MAX_REVIEWER_CATEGORIES, REVIEW_CATEGORIES } from "../constants/reviews-constants";
import { useReviews } from "../hooks/ReviewsContext";
import styles from "../reviews.module.css";
import { formatDateTime } from "../utils/format";
import ReviewReply from "./ReviewReply";

type ReviewCardProps = {
  item: GoogleReviewItem;
  saving: boolean;
  onSave: (input: UpdateGoogleReviewRequest) => void;
  replyBusy: boolean;
  onReply: (text: string) => void;
  onCancelReply: () => void;
};

function sameSet(a: readonly string[], b: readonly string[]): boolean {
  return a.length === b.length && a.every((value) => b.includes(value));
}

function CategoryChips({ values }: { values: GoogleReviewCategory[] }) {
  const { t } = useReviews();
  if (values.length === 0) return <span className={styles.muted}>{t.common.none}</span>;
  return (
    <>
      {values.map((category) => (
        <span key={category} className={styles.chip}>
          {t.categories[category]}
        </span>
      ))}
    </>
  );
}

export default function ReviewCard({
  item,
  saving,
  onSave,
  replyBusy,
  onReply,
  onCancelReply,
}: ReviewCardProps) {
  const { t, access } = useReviews();
  const n = t.negative;
  const [status, setStatus] = useState<GoogleReviewHandlingStatus | "">(item.status ?? "");
  const [product, setProduct] = useState(item.product ?? "");
  const [categories, setCategories] = useState<GoogleReviewCategory[]>(item.reviewerCategories);
  const [feedbackNote, setFeedbackNote] = useState(item.feedbackNote ?? "");
  const [limitHit, setLimitHit] = useState(false);

  function toggleCategory(category: GoogleReviewCategory): void {
    if (categories.includes(category)) {
      setCategories(categories.filter((value) => value !== category));
      setLimitHit(false);
      return;
    }
    if (categories.length >= MAX_REVIEWER_CATEGORIES) {
      setLimitHit(true);
      return;
    }
    setCategories([...categories, category]);
    setLimitHit(false);
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    const input: UpdateGoogleReviewRequest = {
      status: status === "" ? null : status,
      product: product.trim() ? product.trim() : null,
    };
    if (access.canManage) {
      const nextFeedback = feedbackNote.trim() ? feedbackNote.trim() : null;
      if (!sameSet(categories, item.reviewerCategories)) input.reviewerCategories = categories;
      if (nextFeedback !== item.feedbackNote) input.feedbackNote = nextFeedback;
    }
    onSave(input);
  }

  return (
    <article className={styles.card}>
      <header className={styles.cardHead}>
        <span className={styles.rating} aria-label={`${item.rating ?? "-"} / 5`}>
          {item.rating === null ? "—" : "★".repeat(item.rating)}
        </span>
        <span className={styles.strong}>{item.storeName ?? item.storeId}</span>
        <span className={styles.muted}>
          {formatDateTime(item.reviewCreatedAt)} {item.createdAtApprox ? n.approxDate : ""}
        </span>
      </header>
      <p className={styles.reviewText}>{item.reviewText?.trim() ? item.reviewText : n.noText}</p>
      <p className={styles.reply}>
        <strong>{n.reply}：</strong>
        {item.hasReply && item.replyText ? item.replyText : n.noReply}
      </p>
      {access.canManage ? (
        <ReviewReply item={item} busy={replyBusy} onSend={onReply} onCancel={onCancelReply} />
      ) : null}
      <div className={styles.aiRow}>
        <strong>{n.aiCategories}：</strong>
        <CategoryChips values={item.classification} />
        {item.aiReason ? (
          <p className={styles.hint}>
            {n.aiReason}：{item.aiReason}
          </p>
        ) : null}
      </div>

      <form className={styles.editGrid} onSubmit={handleSubmit}>
        <RadioGroup
          legend={n.handling}
          value={status}
          onChange={(value) => setStatus(value as GoogleReviewHandlingStatus | "")}
          options={[
            { value: "", label: n.noStatus },
            { value: "À traiter", label: n.todo },
            { value: "Traité", label: n.done },
          ]}
        />
        <Field label={n.product}>
          <TextField value={product} onChange={(e) => setProduct(e.target.value)} />
        </Field>
        {access.canManage ? (
          <>
            <fieldset className={`${styles.fieldset} ${styles.fullRow}`}>
              <legend>{n.reviewerCategories}</legend>
              {REVIEW_CATEGORIES.map((category) => (
                <Checkbox
                  key={category}
                  label={t.categories[category]}
                  checked={categories.includes(category)}
                  onChange={() => toggleCategory(category)}
                />
              ))}
              {limitHit ? <span className={styles.errorText}>{n.maxCategories}</span> : null}
            </fieldset>
            <Field className={styles.fullRow} label={n.feedbackNote}>
              <TextArea value={feedbackNote} onChange={(e) => setFeedbackNote(e.target.value)} />
            </Field>
          </>
        ) : null}
        <div className={styles.fullRow}>
          <Button variant="primary" type="submit" disabled={saving}>
            {saving ? t.common.saving : t.common.save}
          </Button>
        </div>
      </form>
    </article>
  );
}
