import { useCallback, useMemo, useState } from "react";
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useQuery } from "@tanstack/react-query";
import { recipesQueryKeys } from "@zhao/api";
import type { AuthUser, RecipeCardPage } from "@zhao/types";

import type { AuthLanguage } from "@/features/auth/authCopy";
import { authControlStyles } from "@/features/auth/AuthFormControls";
import { RecipeCardPdfModal } from "@/features/recipes/RecipeCardPdfModal";
import { RecipeCardRow } from "@/features/recipes/RecipeCardRow";
import { RecipeCategoryGrid } from "@/features/recipes/RecipeCategoryGrid";
import { RecipeSearchField } from "@/features/recipes/RecipeSearchField";
import { RECIPE_CARD_COPY } from "@/features/recipes/recipeCardCopy";
import { countPagesByCategory, filterCards } from "@/features/recipes/recipeCardLibrary";
import { recipeCardStyles as styles } from "@/features/recipes/recipeCardStyles";
import { getRecipeText } from "@/features/recipes/recipeDisplay";
import { fetchRecipeCardPages, fetchRecipeCategories } from "@/features/recipes/recipesApi";

type RecipeCardLibraryScreenProps = {
  isActive?: boolean;
  language: AuthLanguage;
  user: AuthUser;
};

/** The cards the viewer pages through, fixed when a card is opened. */
type OpenViewer = { cardId: number; cards: RecipeCardPage[] };

export function RecipeCardLibraryScreen({
  isActive = true,
  language,
  user,
}: RecipeCardLibraryScreenProps) {
  const copy = RECIPE_CARD_COPY[language];
  const [query, setQuery] = useState("");
  const [selectedCategoryId, setSelectedCategoryId] = useState<number | null>(null);
  const [viewer, setViewer] = useState<OpenViewer | null>(null);
  const [isRefreshing, setIsRefreshing] = useState(false);

  const categoriesQuery = useQuery({
    enabled: isActive,
    meta: { persist: true },
    queryKey: recipesQueryKeys.categories(),
    queryFn: fetchRecipeCategories,
  });
  const cardsQuery = useQuery({
    enabled: isActive,
    meta: { persist: true },
    queryKey: recipesQueryKeys.cardPages(),
    queryFn: fetchRecipeCardPages,
  });

  const cards = useMemo(() => cardsQuery.data ?? [], [cardsQuery.data]);
  const allCategories = useMemo(() => categoriesQuery.data ?? [], [categoriesQuery.data]);
  const counts = useMemo(() => countPagesByCategory(cards), [cards]);
  const visibleCategories = useMemo(
    () => allCategories.filter((category) => (counts[category.id] ?? 0) > 0),
    [allCategories, counts],
  );
  const categoryNames = useMemo(
    () => new Map(allCategories.map((c) => [c.id, getRecipeText(c.name, language)])),
    [allCategories, language],
  );

  const isSearching = query.trim().length > 0;
  const results = useMemo(
    () => (isSearching ? filterCards(cards, query) : []),
    [cards, query, isSearching],
  );
  const selectedCategory = visibleCategories.find((category) => category.id === selectedCategoryId);
  const categoryCards = useMemo(
    () => cards.filter((card) => card.categoryId === selectedCategoryId),
    [cards, selectedCategoryId],
  );

  const isLoading = cardsQuery.isPending || categoriesQuery.isPending;
  const hasError = cardsQuery.isError || categoriesQuery.isError;

  const refresh = useCallback(async () => {
    setIsRefreshing(true);
    try {
      await Promise.all([cardsQuery.refetch(), categoriesQuery.refetch()]);
    } finally {
      setIsRefreshing(false);
    }
  }, [cardsQuery, categoriesQuery]);

  const openCard = (card: RecipeCardPage, list: RecipeCardPage[]) =>
    setViewer({ cardId: card.id, cards: list });

  function renderRows(list: RecipeCardPage[], withCategory: boolean) {
    return (
      <View style={styles.list}>
        {list.map((card) => (
          <RecipeCardRow
            key={card.id}
            card={card}
            categoryName={withCategory ? categoryNames.get(card.categoryId ?? -1) : undefined}
            language={language}
            onPress={() => openCard(card, list)}
          />
        ))}
      </View>
    );
  }

  function renderBody() {
    if (isLoading) {
      return (
        <View style={styles.state}>
          <ActivityIndicator />
          <Text style={styles.stateText}>{copy.loading}</Text>
        </View>
      );
    }
    if (hasError) {
      return (
        <View style={styles.state}>
          <Text style={styles.stateText}>{copy.error}</Text>
          <Pressable
            accessibilityRole="button"
            onPress={() => void refresh()}
            style={styles.retryButton}
          >
            <Text style={styles.retryText}>{copy.retry}</Text>
          </Pressable>
        </View>
      );
    }
    if (cards.length === 0) {
      return (
        <View style={styles.state}>
          <Text style={styles.stateText}>{copy.empty}</Text>
        </View>
      );
    }
    if (isSearching) {
      return results.length === 0 ? (
        <View style={styles.state}>
          <Ionicons color={authControlStyles.colors.ink40} name="search" size={28} />
          <Text style={styles.stateText}>{copy.noResults}</Text>
        </View>
      ) : (
        <>
          <Text style={styles.meta}>{copy.resultCount(results.length)}</Text>
          {renderRows(results, true)}
        </>
      );
    }
    if (selectedCategory) {
      return (
        <>
          <Pressable
            accessibilityRole="button"
            onPress={() => setSelectedCategoryId(null)}
            style={styles.backButton}
          >
            <Ionicons color={authControlStyles.colors.red} name="chevron-back" size={18} />
            <Text style={styles.backText}>{copy.back}</Text>
          </Pressable>
          <View style={{ gap: 4 }}>
            <Text style={styles.sectionTitle}>
              {getRecipeText(selectedCategory.name, language)}
            </Text>
            <Text style={styles.meta}>{copy.cardCount(categoryCards.length)}</Text>
          </View>
          {renderRows(categoryCards, false)}
        </>
      );
    }
    return (
      <RecipeCategoryGrid
        cardCount={copy.cardCount}
        categories={visibleCategories}
        counts={counts}
        language={language}
        onSelect={setSelectedCategoryId}
      />
    );
  }

  return (
    <View style={{ flex: 1 }}>
      <ScrollView
        contentContainerStyle={styles.content}
        keyboardDismissMode="on-drag"
        keyboardShouldPersistTaps="handled"
        refreshControl={
          <RefreshControl onRefresh={() => void refresh()} refreshing={isRefreshing} />
        }
      >
        <View style={styles.header}>
          <Text style={styles.kicker}>{copy.kicker}</Text>
          <View style={styles.headerRow}>
            <Text style={styles.title}>{copy.title}</Text>
            {cards.length > 0 ? (
              <View style={styles.countBadge}>
                <Text style={styles.countBadgeText}>{cards.length}</Text>
              </View>
            ) : null}
          </View>
          <Text style={styles.meta}>{copy.subtitle(cards.length)}</Text>
        </View>

        <RecipeSearchField
          clearLabel={copy.clearSearch}
          onChange={setQuery}
          placeholder={copy.searchPlaceholder}
          value={query}
        />

        {renderBody()}
      </ScrollView>

      <RecipeCardPdfModal
        cardId={viewer?.cardId ?? null}
        cards={viewer?.cards ?? []}
        language={language}
        user={user}
        onChange={(cardId) => setViewer((current) => (current ? { ...current, cardId } : current))}
        onClose={() => setViewer(null)}
      />
    </View>
  );
}
