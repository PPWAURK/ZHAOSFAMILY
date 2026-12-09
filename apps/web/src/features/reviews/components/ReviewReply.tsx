"use client";

import { useState } from "react";

import type { GoogleReviewItem } from "@zhao/types";

import { Button, Field, TextArea } from "@/shared/ui";

import { useReviews } from "../hooks/ReviewsContext";
import { useReviewsConfirm } from "../hooks/useReviewsConfirm";
import styles from "../reviews.module.css";

export const REPLY_MAX_LENGTH = 4096;

type ReviewReplyProps = {
  item: GoogleReviewItem;
  busy: boolean;
  onSend: (text: string) => void;
  onCancel: () => void;
};

/** Compose and track a public reply to a Google review (head office only). */
export default function ReviewReply({ item, busy, onSend, onCancel }: ReviewReplyProps) {
  const { t } = useReviews();
  const n = t.negative;
  const confirm = useReviewsConfirm();
  const [text, setText] = useState(item.replyRequestText ?? "");
  const pending = item.replyStatus === "PENDING";
  const failed = item.replyStatus === "FAILED";
  const trimmed = text.trim();
  const tooLong = trimmed.length > REPLY_MAX_LENGTH;
  const canSend = trimmed.length > 0 && !tooLong && !busy && !pending;

  async function handleSend(): Promise<void> {
    if (!canSend) return;
    const ok = await confirm({ message: n.replyConfirm });
    if (ok) onSend(trimmed);
  }

  return (
    <div className={`${styles.replyBox} ${styles.fullRow}`}>
      <Field label={n.replyTitle}>
        <TextArea
          value={text}
          disabled={pending}
          maxLength={REPLY_MAX_LENGTH + 200}
          placeholder={n.replyPlaceholder}
          onChange={(event) => setText(event.target.value)}
        />
      </Field>
      <p className={tooLong ? styles.errorText : styles.hint}>
        {trimmed.length} / {REPLY_MAX_LENGTH} {n.replyChars}
        {item.hasReply && !pending ? ` · ${n.replyOverwrite}` : ""}
      </p>
      {pending ? <p className={styles.hint}>{n.replyPending}</p> : null}
      {failed ? (
        <p className={styles.errorText}>
          {n.replyFailed}
          {item.replyError ? `：${item.replyError}` : ""}
        </p>
      ) : null}
      <div className={styles.actions}>
        {pending ? null : (
          <Button variant="primary" disabled={!canSend} onClick={() => void handleSend()}>
            {item.hasReply ? n.replyEdit : n.replySend}
          </Button>
        )}
        {pending || failed ? (
          <Button disabled={busy} onClick={onCancel}>
            {n.replyCancel}
          </Button>
        ) : null}
      </div>
    </div>
  );
}
