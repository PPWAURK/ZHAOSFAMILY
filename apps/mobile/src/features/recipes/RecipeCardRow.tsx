import { Pressable, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import type { RecipeCardPage } from "@zhao/types";

import type { AuthLanguage } from "@/features/auth/authCopy";
import { authControlStyles } from "@/features/auth/AuthFormControls";
import { cardSubtitle, cardTitle, pageLabel } from "@/features/recipes/recipeCardLibrary";
import { recipeCardStyles as styles } from "@/features/recipes/recipeCardStyles";

type RecipeCardRowProps = {
  card: RecipeCardPage;
  language: AuthLanguage;
  /** Category name, shown above the title in search results. */
  categoryName?: string;
  onPress: () => void;
};

export function RecipeCardRow({ card, language, categoryName, onPress }: RecipeCardRowProps) {
  const title = cardTitle(card, language);
  const subtitle = cardSubtitle(card, language);
  const page = pageLabel(card.sourcePage, language);

  return (
    <Pressable
      accessibilityLabel={page ? `${title}, ${page}` : title}
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [styles.row, pressed && styles.pressed]}
    >
      <View style={styles.rowBody}>
        {categoryName ? <Text style={styles.rowTag}>{categoryName}</Text> : null}
        <Text style={styles.rowTitle}>{title}</Text>
        {subtitle ? <Text style={styles.rowSubtitle}>{subtitle}</Text> : null}
      </View>
      <View style={styles.rowSide}>
        {page ? (
          <View style={styles.pageChip}>
            <Text style={styles.pageChipText}>{page}</Text>
          </View>
        ) : null}
        <Ionicons color={authControlStyles.colors.ink40} name="chevron-forward" size={18} />
      </View>
    </Pressable>
  );
}
