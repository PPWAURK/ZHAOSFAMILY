"use client";

import { Fragment, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import Link from "next/link";

import { useQuery } from "@tanstack/react-query";
import { googleReviewsQueryKeys } from "@zhao/api";

import Sidebar from "@/features/dashboard/components/Sidebar";
import {
  DASHBOARD_LANGUAGES,
  DASHBOARD_MENU_LABELS,
} from "@/features/dashboard/constants/dashboard-copy";

import { REVIEWS_COPY, resolveReviewsLang } from "../constants/reviews-copy";
import { REVIEWS_TABS, type ReviewsTabId } from "../constants/reviews-constants";
import { ReviewsContext, type ReviewsContextValue } from "../hooks/ReviewsContext";
import { usePreferredLang, type DashboardLang } from "../hooks/usePreferredLang";
import { googleReviewsApi } from "../services/reviewsApi";
import { shortStoreName } from "../utils/format";
import styles from "../reviews.module.css";
import StateBlock from "./StateBlock";

type ReviewsFrameProps = {
  tab: ReviewsTabId;
  requireManage?: boolean;
  children: ReactNode;
};

export default function ReviewsFrame({ tab, requireManage = false, children }: ReviewsFrameProps) {
  const [preferredLang, setPreferredLang] = usePreferredLang();
  const [menuOpen, setMenuOpen] = useState(false);
  const tabsRef = useRef<HTMLElement>(null);
  const lang = resolveReviewsLang(preferredLang);
  const t = REVIEWS_COPY[lang];
  const menuLabels = DASHBOARD_MENU_LABELS[preferredLang];

  const accessQuery = useQuery({
    queryKey: googleReviewsQueryKeys.access(),
    queryFn: googleReviewsApi.getAccess,
  });
  const storesQuery = useQuery({
    queryKey: googleReviewsQueryKeys.stores(),
    queryFn: googleReviewsApi.listStores,
  });

  const access = accessQuery.data;
  const stores = storesQuery.data;

  const contextValue = useMemo<ReviewsContextValue | null>(() => {
    if (!access || !stores) return null;
    const names = new Map(stores.map((store) => [store.storeId, shortStoreName(store.storeName)]));
    return {
      lang,
      t,
      access,
      stores,
      storeName: (storeId) => names.get(storeId) ?? storeId,
    };
  }, [access, stores, lang, t]);

  // On narrow screens the tab bar scrolls; keep the current tab in view.
  useEffect(() => {
    const bar = tabsRef.current;
    const current = bar?.querySelector<HTMLElement>('[aria-current="page"]');
    if (bar && current)
      bar.scrollLeft = current.offsetLeft - bar.clientWidth / 2 + current.clientWidth / 2;
  }, [tab, access]);

  const visibleTabs = REVIEWS_TABS.filter((item) => !item.manageOnly || access?.canManage);
  const loadFailed = accessQuery.isError || storesQuery.isError;
  const denied = Boolean(access && requireManage && !access.canManage);

  function renderBody(): ReactNode {
    if (loadFailed) return <StateBlock tone="error">{t.common.loadError}</StateBlock>;
    if (!contextValue) return <StateBlock>{t.common.loading}</StateBlock>;
    if (denied) return <StateBlock tone="error">{t.common.noAccess}</StateBlock>;
    return <ReviewsContext.Provider value={contextValue}>{children}</ReviewsContext.Provider>;
  }

  return (
    <main className={styles.page}>
      <header className={styles.top}>
        <div className={styles.topLeft}>
          <button
            type="button"
            className={styles.menuToggle}
            onClick={() => setMenuOpen((prev) => !prev)}
            aria-expanded={menuOpen}
          >
            <span className={styles.menuToggleIcon} aria-hidden="true">
              <span />
              <span />
              <span />
            </span>
            {menuOpen ? menuLabels.close : menuLabels.open}
          </button>
          <span className={styles.topIndex}>ZHAO / {t.topStage}</span>
        </div>
        <div className={styles.topLang} role="group" aria-label="Language">
          {DASHBOARD_LANGUAGES.map((option, index) => (
            <Fragment key={option.value}>
              {index > 0 ? <span className={styles.topLangSep}>/</span> : null}
              <button
                type="button"
                className={`${styles.topLangBtn} ${
                  preferredLang === option.value ? styles.topLangBtnActive : ""
                }`}
                onClick={() => setPreferredLang(option.value as DashboardLang)}
              >
                {option.label}
              </button>
            </Fragment>
          ))}
        </div>
      </header>

      <section className={styles.main}>
        <p className={styles.kicker}>
          <span className={styles.kickerDot} />
          {t.kicker}
        </p>
        <h1 className={styles.title}>
          {t.title.split("*").map((part, index) =>
            index % 2 === 1 ? (
              <span key={part} className={styles.titleEm}>
                {part}
              </span>
            ) : (
              part
            ),
          )}
        </h1>
        <p className={styles.lede}>{t.lede}</p>

        <nav ref={tabsRef} className={styles.tabs} aria-label={t.title.replaceAll("*", "")}>
          {visibleTabs.map((item) => (
            <Link
              key={item.id}
              href={item.href}
              className={`${styles.tab} ${item.id === tab ? styles.tabActive : ""}`}
              aria-current={item.id === tab ? "page" : undefined}
            >
              {t.tabs[item.id]}
            </Link>
          ))}
        </nav>

        <div className={styles.content}>{renderBody()}</div>

        <div className={styles.backRow}>
          <Link href="/dashboard" className={styles.backLink}>
            ← {t.back}
          </Link>
        </div>
      </section>

      <Sidebar open={menuOpen} onClose={() => setMenuOpen(false)} lang={preferredLang} />
    </main>
  );
}
