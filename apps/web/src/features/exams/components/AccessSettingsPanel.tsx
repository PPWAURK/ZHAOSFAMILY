"use client";

import { useEffect, useState } from "react";
import type { ExamAccessSettings } from "@zhao/types";

import type { ExamBankCopy } from "../constants/exam-bank-copy";
import { describeExamError } from "../constants/exam-errors-copy";
import type { ExamUiLanguage } from "../constants/exam-languages";
import styles from "../exams.module.css";
import { useAsyncData } from "../hooks/useAsyncData";
import { fetchExamAccess, updateExamAccess } from "../services/examAccessApi";
import { toggleRole } from "../utils/accessRoles";

type Props = { copy: ExamBankCopy; lang: ExamUiLanguage };

/** Admin switch: lock online exams and choose which roles may take them. */
export default function AccessSettingsPanel({ copy, lang }: Props) {
  const access = useAsyncData<ExamAccessSettings>(fetchExamAccess, []);
  const [isRestricted, setIsRestricted] = useState(false);
  const [roleIds, setRoleIds] = useState<number[]>([]);
  const [isSaving, setIsSaving] = useState(false);
  const [message, setMessage] = useState<{ text: string; isError: boolean } | null>(null);

  useEffect(() => {
    if (!access.data) return;
    setIsRestricted(access.data.isRestricted);
    setRoleIds(access.data.allowedRoleIds);
  }, [access.data]);

  const save = async () => {
    setIsSaving(true);
    setMessage(null);
    try {
      await updateExamAccess({ isRestricted, allowedRoleIds: roleIds });
      setMessage({ text: copy.access.saved, isError: false });
      access.reload();
    } catch (reason) {
      setMessage({ text: describeExamError(reason, lang), isError: true });
    } finally {
      setIsSaving(false);
    }
  };

  if (access.isLoading && !access.data) return <p className={styles.muted}>{copy.loading}</p>;
  if (access.error || !access.data) return <p className={styles.error}>{copy.loadError}</p>;

  return (
    <section>
      <h2 className={styles.sectionTitle}>{copy.access.title}</h2>
      <p className={styles.muted}>{copy.access.hint}</p>
      <p className={styles.notice}>{copy.access.status(access.data.isRestricted)}</p>
      <label className={styles.checkboxRow}>
        <input
          type="checkbox"
          checked={isRestricted}
          onChange={(e) => setIsRestricted(e.target.checked)}
        />
        {copy.access.restrict}
      </label>
      {isRestricted ? (
        <>
          <h3 className={styles.sectionTitle}>{copy.access.rolesTitle}</h3>
          {access.data.roles.map((role) => (
            <label key={role.id} className={styles.checkboxRow}>
              <input
                type="checkbox"
                checked={roleIds.includes(role.id)}
                onChange={() => setRoleIds((current) => toggleRole(current, role.id))}
              />
              {role.name} · {copy.access.roleUsers(role.userCount)}
              {role.description ? ` · ${role.description}` : ""}
            </label>
          ))}
          <p className={styles.muted}>{copy.access.examinersNote}</p>
        </>
      ) : null}
      <div className={styles.actions}>
        <button
          type="button"
          className={styles.buttonPrimary}
          disabled={isSaving}
          onClick={() => void save()}
        >
          {copy.save}
        </button>
        {message ? (
          <span className={message.isError ? styles.error : styles.notice}>{message.text}</span>
        ) : null}
      </div>
    </section>
  );
}
