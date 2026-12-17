import { Pressable, TextInput, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";

import { authControlStyles } from "@/features/auth/AuthFormControls";
import { recipeCardStyles as styles } from "@/features/recipes/recipeCardStyles";

type RecipeSearchFieldProps = {
  value: string;
  placeholder: string;
  clearLabel: string;
  onChange: (value: string) => void;
};

export function RecipeSearchField({
  value,
  placeholder,
  clearLabel,
  onChange,
}: RecipeSearchFieldProps) {
  const { colors } = authControlStyles;

  return (
    <View style={styles.searchBox}>
      <Ionicons color={colors.ink40} name="search" size={18} />
      <TextInput
        autoCapitalize="none"
        autoCorrect={false}
        onChangeText={onChange}
        placeholder={placeholder}
        placeholderTextColor={colors.ink40}
        returnKeyType="search"
        style={styles.searchInput}
        value={value}
      />
      {value ? (
        <Pressable
          accessibilityLabel={clearLabel}
          accessibilityRole="button"
          hitSlop={8}
          onPress={() => onChange("")}
          style={styles.clearButton}
        >
          <Ionicons color={colors.ink40} name="close-circle" size={20} />
        </Pressable>
      ) : null}
    </View>
  );
}
