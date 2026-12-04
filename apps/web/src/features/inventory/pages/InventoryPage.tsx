"use client";

import { Fragment, useState } from "react";

import Sidebar from "@/features/dashboard/components/Sidebar";
import {
  DASHBOARD_LANGUAGES,
  DASHBOARD_MENU_LABELS,
} from "@/features/dashboard/constants/dashboard-copy";
import AnnualSummaryTab from "@/features/inventory/components/AnnualSummaryTab";
import MarketingTab from "@/features/inventory/components/MarketingTab";
import PurchasesTab from "@/features/inventory/components/PurchasesTab";
import StockOverviewTab from "@/features/inventory/components/StockOverviewTab";
import UniformsTab from "@/features/inventory/components/UniformsTab";
import WithdrawalsTab from "@/features/inventory/components/WithdrawalsTab";
import {
  INVENTORY_COPY,
  INVENTORY_SUPPLIER_NAMES,
  INVENTORY_TABS,
  OFFICE_SUPPLIER_IDS,
} from "@/features/inventory/constants/inventory-copy";
import type { InventoryLang } from "@/features/inventory/constants/inventory-records-copy";
import type { InventoryTab, OfficeSupplierId } from "@/features/inventory/types/bureau";
import { getParisMonth } from "@/features/inventory/utils/inventoryRecords";
import { usePreferredLanguage } from "@/shared/hooks/usePreferredLanguage";
import pageStyles from "@/features/inventory/inventory-page.module.css";
import styles from "@/features/inventory/inventory-tabs.module.css";

type Props = {
  supplierId: OfficeSupplierId;
  tab: InventoryTab;
  onNavigate: (supplierId: OfficeSupplierId, tab: InventoryTab) => void;
};

const FIRST_YEAR = 2026;

function yearOptions(): number[] {
  const current = Number(getParisMonth().slice(0, 4));
  return Array.from({ length: Math.max(1, current - FIRST_YEAR + 1) }, (_, i) => current - i);
}

/** Office inventory: supplier switch + tabs that mirror the office workbook. */
export default function InventoryPage({ supplierId, tab, onNavigate }: Props) {
  const [lang, setLang] = usePreferredLanguage() as [InventoryLang, (lang: InventoryLang) => void];
  const [menuOpen, setMenuOpen] = useState(false);
  const [year, setYear] = useState(() => yearOptions()[0]);
  const t = INVENTORY_COPY[lang];
  const menuLabels = DASHBOARD_MENU_LABELS[lang];
  const tabProps = { copy: t, supplierId, year };

  return (
    <main className={pageStyles.page}>
      <header className={pageStyles.top}>
        <div className={pageStyles.topLeft}>
          <button
            type="button"
            className={`${pageStyles.menuToggle} ${menuOpen ? pageStyles.menuToggleOpen : ""}`}
            onClick={() => setMenuOpen((prev) => !prev)}
            aria-expanded={menuOpen}
            aria-label={menuOpen ? menuLabels.close : menuLabels.open}
          >
            <span className={pageStyles.menuToggleIcon} aria-hidden="true">
              <span />
              <span />
              <span />
            </span>
            {menuOpen ? menuLabels.close : menuLabels.open}
          </button>
          <div className={pageStyles.topIndex}>
            <span>
              <span className={pageStyles.topIndexBold}>ZHAO</span>&nbsp;/&nbsp;FAMILY
            </span>
            <span>{t.topStage}</span>
          </div>
        </div>
        <div className={pageStyles.topLang} role="group" aria-label="Language">
          {DASHBOARD_LANGUAGES.map((option: { value: string; label: string }, index: number) => (
            <Fragment key={option.value}>
              {index > 0 ? <span className={pageStyles.topLangSep}>/</span> : null}
              <button
                type="button"
                className={`${pageStyles.topLangBtn} ${
                  lang === option.value ? pageStyles.topLangBtnActive : ""
                }`}
                onClick={() => setLang(option.value as InventoryLang)}
              >
                {option.label}
              </button>
            </Fragment>
          ))}
        </div>
      </header>

      <section className={pageStyles.main}>
        <p className={pageStyles.kicker}>
          <span className={pageStyles.kickerDot} />
          {t.kicker}
        </p>
        <h1 className={pageStyles.title}>
          {t.title}
          <span className={pageStyles.titleEm}>{t.titleEm}</span>
        </h1>
        <p className={pageStyles.lede}>{t.lede}</p>

        <div className={styles.controls}>
          {tab === "marketing" || tab === "uniforms" ? (
            <span />
          ) : (
            <div className={styles.segmented} role="group" aria-label="Supplier">
              {OFFICE_SUPPLIER_IDS.map((id) => (
                <button
                  key={id}
                  type="button"
                  aria-pressed={id === supplierId}
                  className={`${styles.segment} ${id === supplierId ? styles.segmentActive : ""}`}
                  onClick={() => onNavigate(id, tab)}
                >
                  {INVENTORY_SUPPLIER_NAMES[id]}
                </button>
              ))}
            </div>
          )}
          <label className={styles.field}>
            <span>{t.year}</span>
            <select value={year} onChange={(e) => setYear(Number(e.target.value))}>
              {yearOptions().map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </select>
          </label>
        </div>

        <nav className={styles.tabs} role="tablist" aria-label={t.title}>
          {INVENTORY_TABS.map((id) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={id === tab}
              className={`${styles.tabButton} ${id === tab ? styles.tabButtonActive : ""}`}
              onClick={() => onNavigate(supplierId, id)}
            >
              {t.tabs[id]}
            </button>
          ))}
        </nav>

        <div role="tabpanel" key={`${supplierId}:${tab}:${year}`}>
          {tab === "overview" ? <StockOverviewTab {...tabProps} /> : null}
          {tab === "purchases" ? <PurchasesTab {...tabProps} /> : null}
          {tab === "withdrawals" ? <WithdrawalsTab {...tabProps} lang={lang} /> : null}
          {tab === "annual" ? <AnnualSummaryTab {...tabProps} /> : null}
          {tab === "marketing" ? <MarketingTab copy={t} year={year} /> : null}
          {tab === "uniforms" ? <UniformsTab copy={t} year={year} /> : null}
        </div>

        <div className={pageStyles.backRow}>
          <a href="/dashboard" className={pageStyles.backLink}>
            ← {t.back}
          </a>
        </div>
      </section>

      <footer className={pageStyles.footer}>{t.footer}</footer>
      <Sidebar open={menuOpen} onClose={() => setMenuOpen(false)} lang={lang} />
    </main>
  );
}
