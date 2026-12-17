import type { RecipeCardDetails } from "@zhao/types";

import { cardInfoRows, getRecipeText, ingredientAmount } from "@/features/recipes/recipeDisplay";

const pair = (zh = "", fr = "") => ({ zh, fr });

function details(overrides: Partial<RecipeCardDetails> = {}): RecipeCardDetails {
  return {
    utilisation: pair("砂锅", "Pot en terre"),
    utensils: pair("汤勺", "Louche"),
    allergens: pair(),
    storageInService: pair("常温", "Ambiante"),
    storageAfterService: pair("冷藏", "Frigo"),
    shelfLife: pair("3天", "3 jours"),
    sourcePage: 59,
    ...overrides,
  };
}

describe("ingredientAmount", () => {
  it("scales the quantity by the serving factor", () => {
    expect(ingredientAmount(200, 2)).toBe("400");
  });

  it("keeps one decimal for fractional results", () => {
    expect(ingredientAmount(1, 1.5)).toBe("1.5");
  });

  it("returns an empty string for as-needed ingredients stored as zero", () => {
    expect(ingredientAmount(0, 3)).toBe("");
  });
});

describe("getRecipeText", () => {
  it("prefers the Chinese text for zh and falls back to French", () => {
    expect(getRecipeText(pair("盐", "Sel"), "zh")).toBe("盐");
    expect(getRecipeText(pair("", "Sel"), "zh")).toBe("Sel");
  });

  it("prefers French for en and fr and falls back to Chinese", () => {
    expect(getRecipeText(pair("盐", "Sel"), "fr")).toBe("Sel");
    expect(getRecipeText(pair("盐", ""), "en")).toBe("盐");
  });
});

describe("cardInfoRows", () => {
  it("returns the filled fields in a fixed order", () => {
    expect(cardInfoRows(details(), "zh").map((row) => row.key)).toEqual([
      "utilisation",
      "utensils",
      "storageInService",
      "storageAfterService",
      "shelfLife",
    ]);
  });

  it("skips fields the card leaves empty", () => {
    const keys = cardInfoRows(details(), "fr").map((row) => row.key);

    expect(keys).not.toContain("allergens");
  });

  it("uses the text of the requested language", () => {
    const shelfLife = cardInfoRows(details(), "fr").find((row) => row.key === "shelfLife");

    expect(shelfLife?.value).toBe("3 jours");
  });

  it("returns nothing for null details", () => {
    expect(cardInfoRows(null, "zh")).toEqual([]);
  });
});
