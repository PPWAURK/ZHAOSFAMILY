import { createRecipesApi } from "@zhao/api";
import type { ListRecipesQuery, Recipe, RecipeCardPage, RecipeCategory } from "@zhao/types";
import { mobileApiClient } from "@/lib/api";

const recipesApi = createRecipesApi(mobileApiClient);

export function fetchRecipes(query?: ListRecipesQuery): Promise<Recipe[]> {
  return recipesApi.list(query);
}

export function fetchRecipeCategories(): Promise<RecipeCategory[]> {
  return recipesApi.categories();
}

export function fetchRecipeCardPages(): Promise<RecipeCardPage[]> {
  return recipesApi.cardPages();
}
