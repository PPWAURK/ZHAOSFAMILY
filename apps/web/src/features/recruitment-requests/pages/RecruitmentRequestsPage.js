"use client";

import { useState } from "react";

import { useAuth } from "@/features/auth/context/AuthContext";
import Sidebar from "@/features/dashboard/components/Sidebar";
import {
  DASHBOARD_LANGUAGES,
  DASHBOARD_MENU_LABELS,
} from "@/features/dashboard/constants/dashboard-copy";
import HeadquartersDesk from "@/features/recruitment-requests/components/HeadquartersDesk";
import StoreRequestPanel from "@/features/recruitment-requests/components/StoreRequestPanel";
import { RECRUITMENT_REQUEST_COPY } from "@/features/recruitment-requests/constants/recruitment-requests-copy";
import { usePreferredLanguage } from "@/shared/hooks/usePreferredLanguage";
import styles from "@/features/recruitment-requests/recruitment-requests-page.module.css";
import { TopBar } from "@shared/ui";

export default function RecruitmentRequestsPage() {
  const { user } = useAuth();
  const canManage = (user?.permissions || []).includes("recruitment.request.manage");
  const [lang, setLang] = usePreferredLanguage();
  const [menuOpen, setMenuOpen] = useState(false);
  const t = RECRUITMENT_REQUEST_COPY[lang];
  const menuLabels = DASHBOARD_MENU_LABELS[lang];

  return (
    <main className={styles.page}>
      <TopBar
        menuOpen={menuOpen}
        onToggleMenu={() => setMenuOpen((prev) => !prev)}
        menuLabels={menuLabels}
        family={t.topFamily}
        stage={t.topStage}
        cycle={t.topCycle}
        lang={lang}
        languages={DASHBOARD_LANGUAGES}
        onLangChange={setLang}
      />

      <Sidebar open={menuOpen} onClose={() => setMenuOpen(false)} lang={lang} />

      {canManage ? <HeadquartersDesk lang={lang} /> : <StoreRequestPanel lang={lang} />}

      <footer className={styles.footer}>Since 2011 · ZHAO's Family</footer>
    </main>
  );
}
