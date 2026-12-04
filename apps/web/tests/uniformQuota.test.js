import { describeUniformProduct, previewUniformCart } from "@zhao/utils";

const STATUS = {
  year: 2026,
  priceFactor: 2,
  items: [
    { itemId: 2, nameZh: "短袖", nameFr: "T-shirt", productIds: ["218", "219"], remaining: 4 },
    { itemId: 4, nameZh: "围裙", nameFr: "Tablier", productIds: ["221"], remaining: null },
  ],
};
const line = (productId, quantity) => ({
  key: `${productId}:1`,
  productId,
  quantity,
  unitPrice: 6,
});

describe("uniform quota preview", () => {
  test("adds one extra unit price per piece above the shared remainder", () => {
    const preview = previewUniformCart([line("218", 3), line("219", 3)], STATUS);

    expect(preview.lines.get("218:1")).toEqual({ over: 0, extra: 0 });
    expect(preview.lines.get("219:1")).toEqual({ over: 2, extra: 12 });
    expect(preview.extra).toBe(12);
  });

  test("leaves unlimited products and a missing status alone", () => {
    expect(previewUniformCart([line("221", 50)], STATUS).extra).toBe(0);
    expect(previewUniformCart([line("218", 50)], null).extra).toBe(0);
  });

  test("tells the remainder and the excess of a product", () => {
    const preview = previewUniformCart([line("218", 6)], STATUS);

    expect(describeUniformProduct(STATUS, preview, "218", ["218:1"], "zh")).toEqual({
      summary: "本店 2026 年短袖原价额度剩余 4 件 · 本单后剩 0 件",
      warning: "超出 2 件按 2 倍价",
    });
    expect(describeUniformProduct(STATUS, preview, "221", [], "zh")).toBeNull();
  });
});
