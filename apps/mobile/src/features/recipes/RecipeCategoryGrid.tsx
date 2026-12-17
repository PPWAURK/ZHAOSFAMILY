import { Pressable, Text, View } from "react-native";
import type { RecipeCategory } from "@zhao/types";

import type { AuthLanguage } from "@/features/auth/authCopy";
import type { CardCountByCategory } from "@/features/recipes/recipeCardLibrary";
import { recipeCardStyles as styles } from "@/features/recipes/recipeCardStyles";
import { getRecipeText } from "@/features/recipes/recipeDisplay";

type RecipeCategoryGridProps = {
  categories: readonly RecipeCategory[];
  counts: CardCountByCategory;
  language: AuthLanguage;
  cardCount: (count: number) => string;
  onSelect: (categoryId: number) => void;
};

export function RecipeCategoryGrid({
  categories,
  counts,
  language,
  cardCount,
  onSelect,
}: RecipeCategoryGridProps) {
  return (
    <View style={styles.grid}>
      {categories.map((category) => {
        const count = counts[category.id] ?? 0;
        const name = getRecipeText(category.name, language);
        return (
          <Pressable
            key={category.id}
            accessibilityLabel={`${name}, ${cardCount(count)}`}
            accessibilityRole="button"
            onPress={() => onSelect(category.id)}
            style={({ pressed }) => [styles.tile, pressed && styles.pressed]}
          >
            <Text style={styles.tileCount}>{count}</Text>
            <View style={{ gap: 4 }}>
              <Text numberOfLines={2} style={styles.tileName}>
                {name}
              </Text>
              <Text style={styles.meta}>{cardCount(count)}</Text>
            </View>
          </Pressable>
        );
      })}
    </View>
  );
}
