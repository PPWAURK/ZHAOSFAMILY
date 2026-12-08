"use client";

import Link from "next/link";
import type { ReactNode } from "react";

import { useAuth } from "@/features/auth/context/AuthContext";

import { EXAM_COPY, type ExamCopy } from "../constants/exam-copy";
import type { ExamUiLanguage } from "../constants/exam-languages";
import styles from "../exams.module.css";
import { canTakeOnlineExams } from "../utils/examAccess";
import ExamShell from "./ExamShell";

export type ExamsTab = keyof ExamCopy["tabs"];

const TABS: ReadonlyArray<{ id: ExamsTab; href: string }> = [
  { id: "exams", href: "/dashboard/exams" },
  { id: "materials", href: "/dashboard/exams/materials" },
  { id: "history", href: "/dashboard/exams/history" },
];

type ExamsLayoutProps = {
  active: ExamsTab;
  lang: ExamUiLanguage;
  onLanguageChange: (lang: ExamUiLanguage) => void;
  title: string;
  subtitle?: string;
  children: ReactNode;
};

/**
 * Candidate shell: tab bar + page-level check (exam candidates, examiners and
 * question-bank admins). The menu entry alone is not a guard.
 */
export default function ExamsLayout({
  active,
  lang,
  onLanguageChange,
  title,
  subtitle,
  children,
}: ExamsLayoutProps) {
  const { user, isLoading } = useAuth();
  const copy = EXAM_COPY[lang];
  const isAllowed = canTakeOnlineExams(user);

  return (
    <ExamShell
      lang={lang}
      onLanguageChange={onLanguageChange}
      kicker={copy.kicker}
      title={title}
      subtitle={subtitle}
    >
      <nav className={styles.tabs} aria-label={copy.title}>
        {TABS.map((tab) => (
          <Link
            key={tab.id}
            href={tab.href}
            className={tab.id === active ? styles.tabActive : styles.tab}
          >
            {copy.tabs[tab.id]}
          </Link>
        ))}
      </nav>
      {isLoading ? <p className={styles.muted}>{copy.loading}</p> : null}
      {!isLoading && !isAllowed ? <p className={styles.error}>{copy.noAccess}</p> : null}
      {!isLoading && isAllowed ? children : null}
    </ExamShell>
  );
}
