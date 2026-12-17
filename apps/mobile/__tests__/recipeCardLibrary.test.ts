import type { RecipeCardPage } from "@zhao/types";

import {
  adjacentCards,
  cardSubtitle,
  cardTitle,
  countPagesByCategory,
  filterCards,
  pageLabel,
} from "@/features/recipes/recipeCardLibrary";

function card(overrides: Partial<RecipeCardPage> = {}): RecipeCardPage {
  return {
    id: 1,
    name: "预调芝麻酱汁",
    nameFr: "Sauce sésame",
    categoryId: 3,
    sourcePage: 2,
    status: "published",
    ...overrides,
  };
}

describe("countPagesByCategory", () => {
  it("counts printed pages per category and ignores uncategorised cards", () => {
    // Arrange
    const cards = [
      card({ id: 1, categoryId: 3 }),
      card({ id: 2, categoryId: 3 }),
      card({ id: 3, categoryId: 5 }),
      card({ id: 4, categoryId: null }),
    ];

    // Act
    const counts = countPagesByCategory(cards);

    // Assert
    expect(counts).toEqual({ 3: 2, 5: 1 });
  });
});

describe("cardTitle", () => {
  it("shows the Chinese name in Chinese and the French name otherwise", () => {
    expect(cardTitle(card(), "zh")).toBe("预调芝麻酱汁");
    expect(cardTitle(card(), "fr")).toBe("Sauce sésame");
    expect(cardTitle(card(), "en")).toBe("Sauce sésame");
  });

  it("falls back to the Chinese name when no French name is stored", () => {
    expect(cardTitle(card({ nameFr: null }), "fr")).toBe("预调芝麻酱汁");
  });
});

describe("pageLabel", () => {
  it("labels the printed page in each language", () => {
    expect(pageLabel(22, "zh")).toBe("第 22 页");
    expect(pageLabel(22, "en")).toBe("p. 22");
    expect(pageLabel(22, "fr")).toBe("p. 22");
  });

  it("returns an empty label when the card has no page", () => {
    expect(pageLabel(null, "zh")).toBe("");
  });
});

describe("filterCards", () => {
  const cards = [
    card({ id: 1, name: "预调芝麻酱汁", nameFr: "Sauce sésame", sourcePage: 2 }),
    card({ id: 2, name: "浓缩柚子糖浆", nameFr: "Sirop de pamplemousse", sourcePage: 22 }),
    card({ id: 3, name: "米饭", nameFr: "Riz blanc", sourcePage: 62 }),
  ];

  it("returns every card for an empty or blank query", () => {
    expect(filterCards(cards, "")).toHaveLength(3);
    expect(filterCards(cards, "   ")).toHaveLength(3);
  });

  it("matches the Chinese name", () => {
    expect(filterCards(cards, "柚子").map((c) => c.id)).toEqual([2]);
  });

  it("matches the French name ignoring case and accents", () => {
    expect(filterCards(cards, "SESAME").map((c) => c.id)).toEqual([1]);
  });

  it("matches the printed page number", () => {
    expect(filterCards(cards, "62").map((c) => c.id)).toEqual([3]);
  });

  it("requires every word to match", () => {
    expect(filterCards(cards, "sirop pample").map((c) => c.id)).toEqual([2]);
    expect(filterCards(cards, "sirop riz")).toEqual([]);
  });
});

describe("cardSubtitle", () => {
  it("shows the other language under the title", () => {
    expect(cardSubtitle(card(), "zh")).toBe("Sauce sésame");
    expect(cardSubtitle(card(), "fr")).toBe("预调芝麻酱汁");
  });

  it("is empty when there is no second name to show", () => {
    expect(cardSubtitle(card({ nameFr: null }), "zh")).toBe("");
    expect(cardSubtitle(card({ nameFr: "预调芝麻酱汁" }), "fr")).toBe("");
  });
});

describe("adjacentCards", () => {
  const list = [card({ id: 10 }), card({ id: 11 }), card({ id: 12 })];

  it("returns neighbours and the position in the list", () => {
    const result = adjacentCards(list, 11);

    expect(result?.previous?.id).toBe(10);
    expect(result?.next?.id).toBe(12);
    expect(result?.position).toBe(2);
    expect(result?.total).toBe(3);
  });

  it("has no previous card at the start and no next card at the end", () => {
    expect(adjacentCards(list, 10)?.previous).toBeNull();
    expect(adjacentCards(list, 12)?.next).toBeNull();
  });

  it("returns null when the card is not in the list", () => {
    expect(adjacentCards(list, 99)).toBeNull();
  });
});
