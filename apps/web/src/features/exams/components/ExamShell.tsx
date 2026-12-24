"use client";

import { useState, type ReactNode } from "react";

import Sidebar from "@/features/dashboard/components/Sidebar";
import {
  DASHBOARD_LANGUAGES,
  DASHBOARD_MENU_LABELS,
} from "@/features/dashboard/constants/dashboard-copy";
import dashboardStyles from "@/features/dashboard/dashboard-page.module.css";

import { toUiLanguage, type ExamUiLanguage } from "../constants/exam-languages";
import styles from "../exams.module.css";
import { TopBar } from "@shared/ui";

type ExamShellProps = {
  lang: ExamUiLanguage;
  onLanguageChange: (lang: ExamUiLanguage) => void;
  kicker: string;
  title: string;
  subtitle?: string;
  children: ReactNode;
};

/** Dashboard chrome (menu, language switch, sidebar) shared by every exam page. */
export default function ExamShell({
  lang,
  onLanguageChange,
  kicker,
  title,
  subtitle,
  children,
}: ExamShellProps) {
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const menuLabels = DASHBOARD_MENU_LABELS[lang];

  return (
    <main className={`${dashboardStyles.page} ${styles.page}`}>
      <TopBar
        menuOpen={isMenuOpen}
        onToggleMenu={() => setIsMenuOpen((open) => !open)}
        menuLabels={menuLabels}
        stage="EXAM"
        lang={lang}
        languages={DASHBOARD_LANGUAGES}
        onLangChange={(value) => onLanguageChange(toUiLanguage(value))}
      />

      <section className={styles.content}>
        <p className={styles.kicker}>{kicker}</p>
        <h1 className={styles.title}>{title}</h1>
        {subtitle ? <p className={styles.subtitle}>{subtitle}</p> : null}
        {children}
      </section>

      <Sidebar open={isMenuOpen} onClose={() => setIsMenuOpen(false)} lang={lang} />
    </main>
  );
}
