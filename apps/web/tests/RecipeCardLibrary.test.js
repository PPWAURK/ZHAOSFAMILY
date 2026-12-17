import React from "react";
import ReactTestRenderer from "react-test-renderer";
import RecipeCardLibrary from "@/features/recipes/components/RecipeCardLibrary";

const categories = [
  { id: 1, code: "sauce_base", name: { zh: "基础酱汁", fr: "Sauces de base" } },
  { id: 2, code: "semi_basic", name: { zh: "基础半成品", fr: "Semi-finis de base" } },
  { id: 3, code: "empty", name: { zh: "空分类", fr: "Vide" } },
];

function card(overrides = {}) {
  return {
    id: 10,
    name: "预调芝麻酱汁",
    nameFr: "Sauce sésame",
    categoryId: 1,
    sourcePage: 2,
    status: "published",
    ...overrides,
  };
}

const cards = [
  card({ id: 10, sourcePage: 2 }),
  card({ id: 11, name: "辣椒油", nameFr: "Huile pimentée", sourcePage: 3 }),
  card({ id: 12, name: "米饭", nameFr: "Riz blanc", categoryId: 2, sourcePage: 62 }),
];

function textOf(node) {
  if (node === null || node === undefined) return "";
  if (typeof node === "string") return node;
  return (node.children || []).map(textOf).join("|");
}

function render(overrides = {}) {
  const props = {
    cards,
    categories,
    language: "zh",
    query: "",
    selectedCategoryId: null,
    onQueryChange: jest.fn(),
    onSelectCategory: jest.fn(),
    onOpenCard: jest.fn(),
    ...overrides,
  };
  let renderer;
  ReactTestRenderer.act(() => {
    renderer = ReactTestRenderer.create(<RecipeCardLibrary {...props} />);
  });
  return { props, renderer, text: textOf(renderer.toJSON()) };
}

describe("RecipeCardLibrary home", () => {
  it("lists categories that have cards, with their card counts", () => {
    const { text } = render();

    expect(text).toContain("基础酱汁");
    expect(text).toContain("2 张");
    expect(text).toContain("基础半成品");
    expect(text).toContain("1 张");
  });

  it("hides categories without cards", () => {
    expect(render().text).not.toContain("空分类");
  });

  it("shows the total number of cards", () => {
    expect(render().text).toContain("共 3 张");
  });

  it("selects a category when its tile is pressed", () => {
    const { props, renderer } = render();

    renderer.root.findByProps({ "data-testid": "category-1" }).props.onClick();

    expect(props.onSelectCategory).toHaveBeenCalledWith(1);
  });

  it("uses French names in French", () => {
    expect(render({ language: "fr" }).text).toContain("Sauces de base");
  });
});

describe("RecipeCardLibrary category view", () => {
  it("lists the cards of the category with both names and the page", () => {
    const { text } = render({ selectedCategoryId: 1 });

    expect(text).toContain("预调芝麻酱汁");
    expect(text).toContain("Sauce sésame");
    expect(text).toContain("第 2 页");
    expect(text).toContain("辣椒油");
    expect(text).not.toContain("米饭");
  });

  it("opens a card together with the cards it can page through", () => {
    const { props, renderer } = render({ selectedCategoryId: 1 });

    renderer.root.findByProps({ "data-testid": "card-11" }).props.onClick();

    const [opened, list] = props.onOpenCard.mock.calls[0];
    expect(opened.id).toBe(11);
    expect(list.map((item) => item.id)).toEqual([10, 11]);
  });

  it("goes back to all categories", () => {
    const { props, renderer } = render({ selectedCategoryId: 1 });

    renderer.root.findByProps({ "data-testid": "back-to-categories" }).props.onClick();

    expect(props.onSelectCategory).toHaveBeenCalledWith(null);
  });
});

describe("RecipeCardLibrary search", () => {
  it("shows matching cards with their category name", () => {
    const { text } = render({ query: "sesame" });

    expect(text).toContain("预调芝麻酱汁");
    expect(text).toContain("基础酱汁");
    expect(text).toContain("1 个结果");
    expect(text).not.toContain("辣椒油");
  });

  it("finds a card by its page number", () => {
    expect(render({ query: "62" }).text).toContain("米饭");
  });

  it("says so when nothing matches", () => {
    expect(render({ query: "zzz" }).text).toContain("没有找到匹配的食谱");
  });

  it("reports typed text to the parent", () => {
    const { props, renderer } = render();

    renderer.root.findByProps({ "data-testid": "search-input" }).props.onChange({
      target: { value: "辣" },
    });

    expect(props.onQueryChange).toHaveBeenCalledWith("辣");
  });
});

describe("RecipeCardLibrary empty state", () => {
  it("explains when the user has no cards", () => {
    expect(render({ cards: [] }).text).toContain("当前岗位还没有可查看的食谱");
  });
});
