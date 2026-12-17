import type { AuthLanguage } from "@/features/auth/authCopy";

export type RecipeCardCopy = {
  kicker: string;
  title: string;
  subtitle: (total: number) => string;
  searchPlaceholder: string;
  clearSearch: string;
  back: string;
  cardCount: (count: number) => string;
  resultCount: (count: number) => string;
  empty: string;
  noResults: string;
  error: string;
  retry: string;
  loading: string;
  close: string;
  openLoading: string;
  openError: string;
  previous: string;
  next: string;
  zoomHint: string;
};

export const RECIPE_CARD_COPY: Record<AuthLanguage, RecipeCardCopy> = {
  zh: {
    kicker: "ZHAO · 食谱",
    title: "食谱卡片",
    subtitle: (total) => `共 ${total} 张标准卡片，按分类查看原件`,
    searchPlaceholder: "搜索食谱名称或页码",
    clearSearch: "清除搜索",
    back: "全部分类",
    cardCount: (count) => `${count} 张`,
    resultCount: (count) => `${count} 个结果`,
    empty: "当前岗位还没有可查看的食谱",
    noResults: "没有找到匹配的食谱",
    error: "食谱加载失败",
    retry: "重试",
    loading: "加载中",
    close: "关闭",
    openLoading: "正在打开 PDF",
    openError: "PDF 打开失败",
    previous: "上一张",
    next: "下一张",
    zoomHint: "双指放大查看",
  },
  en: {
    kicker: "ZHAO · RECIPES",
    title: "Recipe cards",
    subtitle: (total) => `${total} standard cards, shown as printed`,
    searchPlaceholder: "Search by name or page",
    clearSearch: "Clear search",
    back: "All categories",
    cardCount: (count) => (count === 1 ? "1 card" : `${count} cards`),
    resultCount: (count) => (count === 1 ? "1 result" : `${count} results`),
    empty: "No recipe cards are available for your role yet",
    noResults: "No matching recipe",
    error: "Could not load recipes",
    retry: "Retry",
    loading: "Loading",
    close: "Close",
    openLoading: "Opening PDF",
    openError: "Could not open the PDF",
    previous: "Previous",
    next: "Next",
    zoomHint: "Pinch to zoom",
  },
  fr: {
    kicker: "ZHAO · RECETTES",
    title: "Fiches recettes",
    subtitle: (total) => `${total} fiches standard, telles qu'imprimées`,
    searchPlaceholder: "Rechercher un nom ou une page",
    clearSearch: "Effacer la recherche",
    back: "Toutes les catégories",
    cardCount: (count) => (count === 1 ? "1 fiche" : `${count} fiches`),
    resultCount: (count) => (count === 1 ? "1 résultat" : `${count} résultats`),
    empty: "Aucune fiche de recette disponible pour votre poste",
    noResults: "Aucune fiche trouvée",
    error: "Impossible de charger les recettes",
    retry: "Réessayer",
    loading: "Chargement",
    close: "Fermer",
    openLoading: "Ouverture du PDF",
    openError: "Impossible d'ouvrir le PDF",
    previous: "Précédente",
    next: "Suivante",
    zoomHint: "Pincer pour zoomer",
  },
};
