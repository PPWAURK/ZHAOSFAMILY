/* global global, beforeAll */
import React from "react";
import ReactTestRenderer from "react-test-renderer";
import RecipeCardViewer from "@/features/recipes/components/RecipeCardViewer";

let mockLastPdfProps = null;

jest.mock("@/shared/components/PdfCanvasViewer", () => ({
  __esModule: true,
  default: (props) => {
    mockLastPdfProps = props;
    return null;
  },
}));

jest.mock("@/features/recipes/services/recipesApi", () => ({
  fetchRecipeCardPdfUrl: jest.fn(() => Promise.resolve("blob:test")),
}));

const cards = [
  { id: 1, name: "酱汁A", nameFr: "A", categoryId: 1, sourcePage: 2, status: "published" },
  { id: 2, name: "酱汁B", nameFr: "B", categoryId: 1, sourcePage: 3, status: "published" },
];

async function render(cardId = 1) {
  let renderer;
  await ReactTestRenderer.act(async () => {
    renderer = ReactTestRenderer.create(
      <RecipeCardViewer
        cards={cards}
        cardId={cardId}
        language="zh"
        watermarkLabel="Tester"
        onChange={jest.fn()}
        onClose={jest.fn()}
      />,
    );
  });
  return renderer;
}

function press(renderer, label) {
  const button = renderer.root.findByProps({ "aria-label": label });
  ReactTestRenderer.act(() => button.props.onClick());
}

beforeAll(() => {
  global.window = { addEventListener: jest.fn(), removeEventListener: jest.fn() };
  global.document = { body: { style: {} } };
  global.URL.revokeObjectURL = jest.fn();
});

describe("RecipeCardViewer zoom", () => {
  it("shows the whole page at first", async () => {
    await render();

    expect(mockLastPdfProps.fit).toBe("page");
    expect(mockLastPdfProps.zoom).toBe(1);
  });

  it("zooms in and out with the buttons", async () => {
    const renderer = await render();

    press(renderer, "放大");
    expect(mockLastPdfProps.zoom).toBe(1.5);
    press(renderer, "放大");
    expect(mockLastPdfProps.zoom).toBe(2);
    press(renderer, "缩小");
    expect(mockLastPdfProps.zoom).toBe(1.5);
  });

  it("stops at the largest step", async () => {
    const renderer = await render();

    for (let i = 0; i < 10; i += 1) press(renderer, "放大");

    expect(mockLastPdfProps.zoom).toBe(4);
    expect(renderer.root.findByProps({ "aria-label": "放大" }).props.disabled).toBe(true);
  });

  it("goes back to the fitted size with the percentage button", async () => {
    const renderer = await render();

    press(renderer, "放大");
    press(renderer, "还原大小");

    expect(mockLastPdfProps.zoom).toBe(1);
  });
});
