"use client";

import { useState } from "react";
import type { ReactNode } from "react";

import styles from "./charts.module.css";

export type ChartView = {
  key: string;
  label: string;
  /** Override the card eyebrow/title/hint while this view is shown. */
  index?: string;
  title?: string;
  hint?: string;
  /** Rendered lazily, so only the active view's chart is mounted. */
  render: () => ReactNode;
};

type ChartCardProps = {
  index?: string;
  title: string;
  hint?: string;
  actions?: ReactNode;
  wide?: boolean;
  /** Several charts in one card, switched with tabs in the header (saves scrolling). */
  views?: ChartView[];
  children?: ReactNode;
};

/** Editorial panel: numbered eyebrow, serif title, hairline frame. */
export default function ChartCard({
  index,
  title,
  hint,
  actions,
  wide,
  views,
  children,
}: ChartCardProps) {
  const [activeKey, setActiveKey] = useState(views?.[0]?.key);
  const active = views?.find((view) => view.key === activeKey) ?? views?.[0];

  return (
    <section className={`${styles.card} ${wide ? styles.cardWide : ""}`}>
      <header className={styles.cardHead}>
        <div className={styles.cardTitleBlock}>
          {(active?.index ?? index) ? (
            <span className={styles.cardIndex}>{active?.index ?? index}</span>
          ) : null}
          <h3 className={styles.cardTitle}>{active?.title ?? title}</h3>
          {(active?.hint ?? hint) ? (
            <p className={styles.cardHint}>{active?.hint ?? hint}</p>
          ) : null}
        </div>
        {views && views.length > 1 ? (
          <div className={styles.viewTabs} role="tablist" aria-label={title}>
            {views.map((view) => (
              <button
                key={view.key}
                type="button"
                role="tab"
                aria-selected={view.key === active?.key}
                className={`${styles.viewTab} ${view.key === active?.key ? styles.viewTabActive : ""}`}
                onClick={() => setActiveKey(view.key)}
              >
                {view.label}
              </button>
            ))}
          </div>
        ) : null}
        {actions ? <div className={styles.cardActions}>{actions}</div> : null}
      </header>
      <div className={styles.cardBody}>{views ? active?.render() : children}</div>
    </section>
  );
}
