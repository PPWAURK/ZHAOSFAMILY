import type { RecipeCardPage, RecipeCategory } from "@zhao/types";
import {
  cardSubtitle,
  cardTitle,
  countPagesByCategory,
  filterCards,
  pageLabel,
  type RecipeCardLanguage,
} from "@zhao/utils";
import { RECIPE_CARD_COPY } from "@/features/recipes/constants/recipe-card-copy";
import styles from "@/features/recipes/recipe-card-library.module.css";

type RecipeCardLibraryProps = {
  cards: readonly RecipeCardPage[];
  categories: readonly RecipeCategory[];
  language: RecipeCardLanguage;
  query: string;
  selectedCategoryId: number | null;
  onQueryChange: (query: string) => void;
  onSelectCategory: (categoryId: number | null) => void;
  /** Called with the card and the list the viewer can page through. */
  onOpenCard: (card: RecipeCardPage, list: RecipeCardPage[]) => void;
};

function categoryName(category: RecipeCategory, language: RecipeCardLanguage): string {
  return language === "zh" ? category.name.zh : category.name.fr || category.name.zh;
}

/** The card browser: search, category tiles and the card list. Fully controlled. */
export default function RecipeCardLibrary({
  cards,
  categories,
  language,
  query,
  selectedCategoryId,
  onQueryChange,
  onSelectCategory,
  onOpenCard,
}: RecipeCardLibraryProps) {
  const copy = RECIPE_CARD_COPY[language];
  const counts = countPagesByCategory(cards);
  const visibleCategories = categories.filter((category) => (counts[category.id] ?? 0) > 0);
  const names = new Map(
    categories.map((category) => [category.id, categoryName(category, language)]),
  );
  const isSearching = query.trim().length > 0;
  const results = isSearching ? filterCards(cards, query) : [];
  const selected = visibleCategories.find((category) => category.id === selectedCategoryId);
  const categoryCards = cards.filter((card) => card.categoryId === selectedCategoryId);

  function renderRows(list: RecipeCardPage[], withCategory: boolean) {
    return (
      <ul className={styles.list}>
        {list.map((card) => {
          const subtitle = cardSubtitle(card, language);
          const category = withCategory ? names.get(card.categoryId ?? -1) : undefined;
          return (
            <li key={card.id}>
              <button
                type="button"
                className={styles.row}
                data-testid={`card-${card.id}`}
                onClick={() => onOpenCard(card, list)}
              >
                <span className={styles.rowBody}>
                  {category ? <span className={styles.rowTag}>{category}</span> : null}
                  <span className={styles.rowTitle}>{cardTitle(card, language)}</span>
                  {subtitle ? <span className={styles.rowSubtitle}>{subtitle}</span> : null}
                </span>
                {card.sourcePage !== null ? (
                  <span className={styles.pageChip}>{pageLabel(card.sourcePage, language)}</span>
                ) : null}
                <span className={styles.chevron} aria-hidden="true">
                  ›
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    );
  }

  function renderBody() {
    if (cards.length === 0) {
      return <p className={styles.state}>{copy.empty}</p>;
    }
    if (isSearching) {
      if (results.length === 0) {
        return <p className={styles.state}>{copy.noResults}</p>;
      }
      return (
        <>
          <p className={styles.meta}>{copy.resultCount(results.length)}</p>
          {renderRows(results, true)}
        </>
      );
    }
    if (selected) {
      return (
        <>
          <button
            type="button"
            className={styles.back}
            data-testid="back-to-categories"
            onClick={() => onSelectCategory(null)}
          >
            ‹ {copy.back}
          </button>
          <div className={styles.sectionHead}>
            <h2>{categoryName(selected, language)}</h2>
            <p className={styles.meta}>{copy.cardCount(categoryCards.length)}</p>
          </div>
          {renderRows(categoryCards, false)}
        </>
      );
    }
    return (
      <div className={styles.grid}>
        {visibleCategories.map((category) => (
          <button
            key={category.id}
            type="button"
            className={styles.tile}
            data-testid={`category-${category.id}`}
            onClick={() => onSelectCategory(category.id)}
          >
            <span className={styles.tileCount}>{counts[category.id]}</span>
            <span className={styles.tileName}>{categoryName(category, language)}</span>
            <span className={styles.meta}>{copy.cardCount(counts[category.id] ?? 0)}</span>
          </button>
        ))}
      </div>
    );
  }

  return (
    <div className={styles.library}>
      <header className={styles.heading}>
        <p className={styles.kicker}>{copy.kicker}</p>
        <h1>
          {copy.title}
          {cards.length > 0 ? <span className={styles.countBadge}>{cards.length}</span> : null}
        </h1>
        <p className={styles.meta}>{copy.subtitle(cards.length)}</p>
      </header>
      <div className={styles.search}>
        <input
          type="search"
          value={query}
          placeholder={copy.searchPlaceholder}
          aria-label={copy.searchPlaceholder}
          data-testid="search-input"
          onChange={(event) => onQueryChange(event.target.value)}
        />
        {query ? (
          <button
            type="button"
            className={styles.clear}
            aria-label={copy.clearSearch}
            onClick={() => onQueryChange("")}
          >
            ×
          </button>
        ) : null}
      </div>
      {renderBody()}
    </div>
  );
}
