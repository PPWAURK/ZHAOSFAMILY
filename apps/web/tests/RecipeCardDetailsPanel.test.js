import React from "react";
import ReactTestRenderer from "react-test-renderer";
import RecipeCardDetailsPanel from "@/features/recipes/components/RecipeCardDetailsPanel";

const pair = (zh = "", fr = "") => ({ zh, fr });

function details(overrides = {}) {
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

function textOf(node) {
  if (typeof node === "string") return node;
  return (node.children || []).map(textOf).join("");
}

function render(props) {
  let renderer;
  ReactTestRenderer.act(() => {
    renderer = ReactTestRenderer.create(<RecipeCardDetailsPanel {...props} />);
  });
  return textOf(renderer.toJSON());
}

describe("RecipeCardDetailsPanel", () => {
  it("shows both languages of each printed field", () => {
    const text = render({ details: details() });

    expect(text).toContain("砂锅 / Pot en terre");
    expect(text).toContain("3天 / 3 jours");
  });

  it("shows a dash for fields the card leaves empty", () => {
    const text = render({ details: details() });

    expect(text).toContain("易过敏源 / Allergènes—");
  });

  it("does not repeat identical zh and fr text", () => {
    const text = render({ details: details({ utensils: pair("Bac 1/3N", "Bac 1/3N") }) });

    expect(text).toContain("Bac 1/3N");
    expect(text).not.toContain("Bac 1/3N / Bac 1/3N");
  });

  it("shows the source page when known", () => {
    expect(render({ details: details() })).toContain("第 59 页");
    expect(render({ details: details({ sourcePage: null }) })).not.toContain("第");
  });
});
