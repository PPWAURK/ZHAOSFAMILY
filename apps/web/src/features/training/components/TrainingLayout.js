"use client";

import { useState } from "react";
import { motion } from "motion/react";
import Link from "next/link";

import Sidebar from "@/features/dashboard/components/Sidebar";
import {
  DASHBOARD_LANGUAGES,
  DASHBOARD_MENU_LABELS,
} from "@/features/dashboard/constants/dashboard-copy";
import { usePreferredLanguage } from "@/shared/hooks/usePreferredLanguage";
import styles from "@/features/training/training-page.module.css";
import { TopBar } from "@shared/ui";

export default function TrainingLayout({ pageCopy, children }) {
  const [lang, setLang] = usePreferredLanguage();
  const [menuOpen, setMenuOpen] = useState(false);
  const menuLabels = DASHBOARD_MENU_LABELS[lang];
  const t = pageCopy[lang];

  return (
    <main className={styles.page}>
      <TopBar
        menuOpen={menuOpen}
        onToggleMenu={() => setMenuOpen((prev) => !prev)}
        menuLabels={menuLabels}
        family={t.shared.topFamily}
        stage={t.page.topStage}
        cycle={t.shared.topCycle}
        lang={lang}
        languages={DASHBOARD_LANGUAGES}
        onLangChange={setLang}
      />

      <motion.section
        className={styles.main}
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
      >
        <p className={styles.kicker}>
          <span className={styles.kickerDot} />
          {t.page.kicker}
        </p>

        <h1 className={styles.title}>
          {t.page.title}
          <span className={styles.titleEm}>{t.page.titleEm}</span>
          {t.page.titleSuffix}
        </h1>

        <p className={styles.lede}>{t.page.lede}</p>

        {children({ lang, t, styles })}

        <div className={styles.backRow}>
          <Link href="/dashboard" className={styles.backLink}>
            ← {t.shared.backHome}
          </Link>
        </div>
      </motion.section>

      <footer className={styles.footer}>{t.shared.footer}</footer>

      <Sidebar open={menuOpen} onClose={() => setMenuOpen(false)} lang={lang} />
    </main>
  );
}
