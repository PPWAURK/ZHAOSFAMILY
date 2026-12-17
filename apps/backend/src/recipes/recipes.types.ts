export const RECIPE_STATUSES = ['draft', 'published'] as const;

export type RecipeStatus = (typeof RECIPE_STATUSES)[number];

export type RecipeActor = {
  id: number;
  jobRole: string | null;
  permissions: string[];
};

export type RecipeLocalizedText = {
  zh: string;
  fr: string;
};

export type RecipeIngredientItem = {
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

export type RecipeCardPageItem = {
  id: number;
  name: string;
  nameFr: string | null;
  categoryId: number | null;
  sourcePage: number | null;
  status: RecipeStatus;
};

export type RecipeCategoryItem = {
  id: number;
  code: string;
  name: RecipeLocalizedText;
};

export type RecipeStepItem = {
  id: number;
  instruction: RecipeLocalizedText;
  sortOrder: number;
};

export type RecipeItem = {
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
  ingredients: RecipeIngredientItem[];
  steps: RecipeStepItem[];
  createdAt: string;
  updatedAt: string;
};
