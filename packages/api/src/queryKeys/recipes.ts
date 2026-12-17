export const recipesQueryKeys = {
  all: ["recipes"] as const,
  categories: () => ["recipes", "categories"] as const,
  cardPages: () => ["recipes", "cards"] as const,
  lists: () => ["recipes", "list"] as const,
  detail: (id: number | string) => ["recipes", "detail", String(id)] as const,
};
