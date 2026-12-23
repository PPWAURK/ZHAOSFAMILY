"use client";

import { Fragment } from "react";

import styles from "./topbar.module.css";

export type TopBarLanguage = { value: string; label: string };

type TopBarProps = {
  menuOpen: boolean;
  onToggleMenu: () => void;
  menuLabels: { open: string; close: string };
  family?: string;
  stage: string;
  cycle?: string;
  lang: string;
  languages: readonly TopBarLanguage[];
  onLangChange: (value: string) => void;
};

export default function TopBar({
  menuOpen,
  onToggleMenu,
  menuLabels,
  family = "FAMILY",
  stage,
  cycle,
  lang,
  languages,
  onLangChange,
}: TopBarProps) {
  const menuLabel = menuOpen ? menuLabels.close : menuLabels.open;

  return (
    <header className={styles.top}>
      <div className={styles.topLeft}>
        <button
          type="button"
          className={`${styles.menuToggle} ${menuOpen ? styles.menuToggleOpen : ""}`}
          onClick={onToggleMenu}
          aria-expanded={menuOpen}
          aria-label={menuLabel}
        >
          <span className={styles.menuToggleIcon} aria-hidden="true">
            <span />
            <span />
            <span />
          </span>
          {menuLabel}
        </button>

        <div className={styles.topIndex}>
          <span>
            <span className={styles.topIndexBold}>ZHAO</span>
            &nbsp;/&nbsp;{family}
          </span>
          <span>{stage}</span>
          {cycle ? <span>{cycle}</span> : null}
        </div>
      </div>

      <div className={styles.topLang} role="group" aria-label="Language">
        {languages.map((option, index) => (
          <Fragment key={option.value}>
            {index > 0 ? <span className={styles.topLangSep}>/</span> : null}
            <button
              type="button"
              className={`${styles.topLangBtn} ${
                lang === option.value ? styles.topLangBtnActive : ""
              }`}
              onClick={() => onLangChange(option.value)}
            >
              {option.label}
            </button>
          </Fragment>
        ))}
      </div>
    </header>
  );
}
