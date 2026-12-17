export type RecipeStatus = "draft" | "published";

export type RecipeLocalizedText = {
  zh: string;
  fr: string;
};

export type RecipeIngredient = {
  id: number;
  name: RecipeLocalizedText;
  quantity: number;
  unit: RecipeLocalizedText;
  /** Original quantity text when it does not fit quantity + unit. */
  rawQuantity: string | null;
  sortOrder: number;
};

export type RecipeCardDetails = {
  utilisation: RecipeLocalizedText;
  utensils: RecipeLocalizedText;
  allergens: RecipeLocalizedText;
  storageInService: RecipeLocalizedText;
  storageAfterService: RecipeLocalizedText;
  shelfLife: RecipeLocalizedText;
  sourcePage: number | null;
};

export type RecipeCategory = {
  id: number;
  code: string;
  name: RecipeLocalizedText;
};

/** One printed recipe card, listed for the PDF library. */
export type RecipeCardPage = {
  id: number;
  name: string;
  nameFr: string | null;
  categoryId: number | null;
  sourcePage: number | null;
  status: RecipeStatus;
};

export type RecipeStep = {
  id: number;
  instruction: RecipeLocalizedText;
  sortOrder: number;
};

export type Recipe = {
  id: number;
  name: RecipeLocalizedText;
  category: RecipeLocalizedText;
  categoryId: number | null;
  cardDetails: RecipeCardDetails | null;
  tags: RecipeLocalizedText[];
  servings: number;
  preparationMinutes: number;
  cookingMinutes: number;
  coverImageUrl: string | null;
  finishedImageUrl: string | null;
  note: RecipeLocalizedText | null;
  status: RecipeStatus;
  jobRoles: string[];
  ingredients: RecipeIngredient[];
  steps: RecipeStep[];
  createdAt: string;
  updatedAt: string;
};
