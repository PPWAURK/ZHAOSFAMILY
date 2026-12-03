"use client";

import { useEffect, useState } from "react";
import type { ExamAccessSettings } from "@zhao/types";

import type { ExamBankCopy } from "../constants/exam-bank-copy";
import { describeExamError } from "../constants/exam-errors-copy";
import type { ExamUiLanguage } from "../constants/exam-languages";
import styles from "../exams.module.css";
import panel from "./AccessSettingsPanel.module.css";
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

  const isLocked = isRestricted;

  return (
    <section className={panel.panel}>
      <div className={panel.header}>
        <div>
          <h2 className={panel.title}>{copy.access.title}</h2>
          <p className={panel.hint}>{copy.access.hint}</p>
        </div>
        <label className={panel.switch}>
          <input
            type="checkbox"
            className={panel.switchInput}
            checked={isRestricted}
            onChange={(e) => setIsRestricted(e.target.checked)}
          />
          <span className={panel.track} aria-hidden="true" />
          {copy.access.restrict}
        </label>
      </div>
      <span className={`${panel.status} ${access.data.isRestricted ? panel.statusLocked : ""}`}>
        {copy.access.status(access.data.isRestricted)}
      </span>
      {isLocked ? (
        <>
          <h3 className={panel.rolesTitle}>{copy.access.rolesTitle}</h3>
          <div className={panel.grid}>
            {access.data.roles.map((role) => {
              const info = copy.access.roleInfo[role.name];
              const isOn = roleIds.includes(role.id);
              return (
                <label
                  key={role.id}
                  className={`${panel.role} ${isOn ? panel.roleOn : ""} ${role.userCount === 0 ? panel.roleEmpty : ""}`}
                >
                  <input
                    type="checkbox"
                    checked={isOn}
                    onChange={() => setRoleIds((current) => toggleRole(current, role.id))}
                  />
                  <span className={panel.roleBody}>
                    <span className={panel.roleName}>{info?.label ?? role.name}</span>
                    <span className={panel.roleMeta}>
                      {copy.access.roleUsers(role.userCount)}
                      {(info?.description ?? role.description)
                        ? ` · ${info?.description ?? role.description}`
                        : ""}
                    </span>
                  </span>
                </label>
              );
            })}
          </div>
          <p className={panel.note}>{copy.access.examinersNote}</p>
        </>
      ) : null}
      <div className={panel.footer}>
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
