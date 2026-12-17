"use client";

import { Fragment, useCallback, useState } from "react";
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
      <header className={shell.top}>
        <div className={shell.topLeft}>
          <button
            type="button"
            className={`${shell.menuToggle} ${menuOpen ? shell.menuToggleOpen : ""}`}
            onClick={() => setMenuOpen((open) => !open)}
            aria-expanded={menuOpen}
            aria-label={menuOpen ? menuLabels.close : menuLabels.open}
          >
            <span className={shell.menuToggleIcon} aria-hidden="true">
              <span />
              <span />
              <span />
            </span>
            {menuOpen ? menuLabels.close : menuLabels.open}
          </button>
          <div className={shell.topIndex}>
            <span>
              <span className={shell.topIndexBold}>ZHAO</span>&nbsp;/&nbsp;FAMILY
            </span>
            <span>食谱 · RECIPES</span>
          </div>
        </div>
        <div className={shell.topLang} role="group" aria-label="Language">
          {DASHBOARD_LANGUAGES.map((option, index) => (
            <Fragment key={option.value}>
              {index > 0 ? <span className={shell.topLangSep}>/</span> : null}
              <button
                type="button"
                className={`${shell.topLangBtn} ${lang === option.value ? shell.topLangActive : ""}`}
                onClick={() => setLang(option.value as RecipeCardLanguage)}
              >
                {option.label}
              </button>
            </Fragment>
          ))}
        </div>
      </header>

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
