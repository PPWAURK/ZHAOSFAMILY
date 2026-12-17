import type { RecipeCardDetails, RecipeLocalizedText } from "@zhao/types";

import styles from "@/features/recipes/components/recipe-card-details-panel.module.css";

const DETAIL_ROWS: ReadonlyArray<{
  key: keyof Omit<RecipeCardDetails, "sourcePage">;
  label: string;
}> = [
  { key: "utilisation", label: "适用菜品 / Utilisation" },
  { key: "utensils", label: "使用器具 / Ustensile" },
  { key: "allergens", label: "易过敏源 / Allergènes" },
  { key: "storageInService", label: "餐期保存 / En service" },
  { key: "storageAfterService", label: "非餐期保存 / Après service" },
  { key: "shelfLife", label: "保质期 / Durée" },
];

function joinLanguages(value: RecipeLocalizedText): string {
  const parts = [value.zh.trim(), value.fr.trim()].filter(Boolean);
  return parts.length === 2 && parts[0] === parts[1] ? parts[0] : parts.join(" / ");
}

type RecipeCardDetailsPanelProps = {
  details: RecipeCardDetails;
};

/** Read-only fields printed on the mise-en-place card. */
export default function RecipeCardDetailsPanel({ details }: RecipeCardDetailsPanelProps) {
  return (
    <section className={styles.panel} aria-label="食谱卡片信息">
      <div className={styles.heading}>
        <h3>卡片信息</h3>
        {details.sourcePage ? <small>来源：标准手册第 {details.sourcePage} 页</small> : null}
      </div>
      <dl className={styles.list}>
        {DETAIL_ROWS.map(({ key, label }) => (
          <div key={key} className={styles.row}>
            <dt>{label}</dt>
            <dd>{joinLanguages(details[key]) || "—"}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
