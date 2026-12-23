"use client";

import { useCallback, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { recipesQueryKeys } from "@zhao/api";
import type { RecipeCardPage } from "@zhao/types";
import type { RecipeCardLanguage } from "@zhao/utils";
import { useAuth } from "@/features/auth/context/AuthContext";
import Sidebar from "@/features/dashboard/components/Sidebar";
import {
  DASHBOARD_LANGUAGES,
  DASHBOARD_MENU_LABELS,
} from "@/features/dashboard/constants/dashboard-copy";
import RecipeCardLibrary from "@/features/recipes/components/RecipeCardLibrary";
import RecipeCardViewer from "@/features/recipes/components/RecipeCardViewer";
import { RECIPE_CARD_COPY } from "@/features/recipes/constants/recipe-card-copy";
import shell from "@/features/recipes/recipe-management-page.module.css";
import styles from "@/features/recipes/recipe-card-library.module.css";
import {
  fetchRecipeCardPages,
  fetchRecipeCategories,
} from "@/features/recipes/services/recipesApi";
import { usePreferredLanguage } from "@/shared/hooks/usePreferredLanguage";
import { TopBar } from "@shared/ui";

type OpenViewer = { cardId: number; cards: RecipeCardPage[] };

function resolveWatermarkLabel(
  user: {
    name?: string | null;
    givenName?: string | null;
    familyName?: string | null;
    email?: string | null;
  } | null,
): string {
  const name =
    user?.name?.trim() || [user?.givenName, user?.familyName].filter(Boolean).join(" ").trim();

  return [name, user?.email?.trim()].filter(Boolean).join(" · ");
}

export default function RecipeCardLibraryPage() {
  const { user } = useAuth();
  const [lang, setLang] = usePreferredLanguage() as [
    RecipeCardLanguage,
    (language: RecipeCardLanguage) => void,
  ];
  const copy = RECIPE_CARD_COPY[lang];
  const menuLabels = DASHBOARD_MENU_LABELS[lang];
  const [menuOpen, setMenuOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [selectedCategoryId, setSelectedCategoryId] = useState<number | null>(null);
  const [viewer, setViewer] = useState<OpenViewer | null>(null);

  const cardsQuery = useQuery({
    queryKey: recipesQueryKeys.cardPages(),
    queryFn: fetchRecipeCardPages,
  });
  const categoriesQuery = useQuery({
    queryKey: recipesQueryKeys.categories(),
    queryFn: fetchRecipeCategories,
  });

  const changeViewerCard = useCallback(
    (cardId: number) => setViewer((current) => (current ? { ...current, cardId } : current)),
    [],
  );
  const closeViewer = useCallback(() => setViewer(null), []);

  const isLoading = cardsQuery.isPending || categoriesQuery.isPending;
  const hasError = cardsQuery.isError || categoriesQuery.isError;

  function renderContent() {
    if (isLoading) return <p className={styles.state}>{copy.loading}</p>;
    if (hasError) {
      return (
        <div className={styles.state}>
          <p>{copy.error}</p>
          <button
            type="button"
            className={styles.retry}
            onClick={() => {
              void cardsQuery.refetch();
              void categoriesQuery.refetch();
            }}
          >
            {copy.retry}
          </button>
        </div>
      );
    }
    return (
      <RecipeCardLibrary
        cards={cardsQuery.data ?? []}
        categories={categoriesQuery.data ?? []}
        language={lang}
        query={query}
        selectedCategoryId={selectedCategoryId}
        onQueryChange={setQuery}
        onSelectCategory={setSelectedCategoryId}
        onOpenCard={(card, list) => setViewer({ cardId: card.id, cards: list })}
      />
    );
  }

  return (
    <main className={shell.page}>
      <TopBar
        menuOpen={menuOpen}
        onToggleMenu={() => setMenuOpen((open) => !open)}
        menuLabels={menuLabels}
        stage="食谱 · RECIPES"
        lang={lang}
        languages={DASHBOARD_LANGUAGES}
        onLangChange={(value) => setLang(value as RecipeCardLanguage)}
      />

      <section className={styles.workspace}>{renderContent()}</section>

      {viewer ? (
        <RecipeCardViewer
          cards={viewer.cards}
          cardId={viewer.cardId}
          language={lang}
          watermarkLabel={resolveWatermarkLabel(user)}
          onChange={changeViewerCard}
          onClose={closeViewer}
        />
      ) : null}
      <Sidebar open={menuOpen} onClose={() => setMenuOpen(false)} lang={lang} />
    </main>
  );
}
