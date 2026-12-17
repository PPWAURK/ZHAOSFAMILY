import { Text, View } from "react-native";
import type { RecipeCardDetails } from "@zhao/types";

import type { AuthLanguage } from "@/features/auth/authCopy";
import { cardInfoRows, type CardInfoKey } from "@/features/recipes/recipeDisplay";
import { recipeStyles as styles } from "@/features/recipes/recipeStyles";

const LABELS: Record<AuthLanguage, Record<CardInfoKey | "title", string>> = {
  zh: {
    title: "标准信息",
    utilisation: "适用菜品",
    utensils: "使用器具",
    allergens: "易过敏源",
    storageInService: "餐期保存",
    storageAfterService: "非餐期保存",
    shelfLife: "保质期",
  },
  en: {
    title: "Standards",
    utilisation: "Used for",
    utensils: "Utensils",
    allergens: "Allergens",
    storageInService: "Storage in service",
    storageAfterService: "Storage after service",
    shelfLife: "Shelf life",
  },
  fr: {
    title: "Fiche technique",
    utilisation: "Utilisation",
    utensils: "Ustensiles",
    allergens: "Allergènes",
    storageInService: "Conservation en service",
    storageAfterService: "Conservation après service",
    shelfLife: "Durée de conservation",
  },
};

type RecipeCardInfoProps = {
  details: RecipeCardDetails | null;
  kicker: string;
  language: AuthLanguage;
};

/** Printed mise-en-place card fields; renders nothing when the card has none. */
export function RecipeCardInfo({ details, kicker, language }: RecipeCardInfoProps) {
  const rows = cardInfoRows(details, language);
  if (rows.length === 0) return null;
  const labels = LABELS[language];

  return (
    <View style={styles.section}>
      <Text style={styles.sectionKicker}>
        {kicker} · {labels.title}
      </Text>
      {rows.map((row) => (
        <View key={row.key} style={styles.cardInfoRow}>
          <Text style={styles.cardInfoLabel}>{labels[row.key]}</Text>
          <Text style={styles.cardInfoValue}>{row.value}</Text>
        </View>
      ))}
    </View>
  );
}
