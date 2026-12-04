import React from "react";
import ReactTestRenderer from "react-test-renderer";

import UniformsTab from "@/features/inventory/components/UniformsTab";
import { INVENTORY_COPY } from "@/features/inventory/constants/inventory-copy";
import {
  fetchUniformOverview,
  saveUniformHeadcount,
  saveUniformRules,
} from "@/features/inventory/services/uniformAdminApi";

jest.mock("@/features/inventory/services/uniformAdminApi", () => ({
  fetchUniformOverview: jest.fn(),
  saveUniformHeadcount: jest.fn(),
  saveUniformRules: jest.fn(),
}));

const { act } = ReactTestRenderer;
const copy = INVENTORY_COPY.zh;
const OVERVIEW = {
  year: 2026,
  quotaMultiplier: 2,
  priceFactor: 2,
  items: [{ id: 2, nameZh: "短袖", nameFr: "T-shirt", perPerson: 2, productIds: ["218"] }],
  products: [
    { id: "218", nameCn: "工服T恤", designationFr: null, unit: "XL", unitPriceHt: 0 },
    { id: "219", nameCn: "工服T恤", designationFr: null, unit: "L", unitPriceHt: 6 },
  ],
  stores: [
    {
      restaurantId: 3,
      name: "ZHAO Opéra",
      headcount: 10,
      usage: [{ itemId: 2, quota: 40, used: 38, remaining: 2 }],
    },
  ],
};

async function renderTab() {
  let renderer;
  await act(async () => {
    renderer = ReactTestRenderer.create(<UniformsTab copy={copy} year={2026} />);
  });
  return renderer;
}

const byLabel = (renderer, label) =>
  renderer.root.find((node) => typeof node.type === "string" && node.props["aria-label"] === label);

describe("uniform quota tab", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    fetchUniformOverview.mockResolvedValue(OVERVIEW);
    saveUniformHeadcount.mockResolvedValue({ success: true });
    saveUniformRules.mockResolvedValue({ success: true });
  });

  test("shows what each store has left and warns about a missing price", async () => {
    const renderer = await renderTab();
    const text = JSON.stringify(renderer.toJSON());

    expect(text).toContain(copy.uniforms.remaining(2));
    expect(text).toContain(copy.uniforms.usedOfQuota(38, 40));
    expect(text).toContain(copy.uniforms.noPrice);
  });

  test("saves a headcount when the field is left", async () => {
    const renderer = await renderTab();
    const label = `ZHAO Opéra ${copy.uniforms.headcount}`;
    act(() => byLabel(renderer, label).props.onChange({ target: { value: "12" } }));

    await act(async () => byLabel(renderer, label).props.onBlur());

    expect(saveUniformHeadcount).toHaveBeenCalledWith({ restaurantId: 3, headcount: 12 });
  });

  test("saves the rules, an empty figure meaning no limit", async () => {
    const renderer = await renderTab();
    const label = `短袖 ${copy.uniforms.perPerson}`;
    act(() => byLabel(renderer, label).props.onChange({ target: { value: "" } }));

    await act(async () => {
      renderer.root.findByType("form").props.onSubmit({ preventDefault: () => undefined });
    });

    expect(saveUniformRules).toHaveBeenCalledWith({
      quotaMultiplier: 2,
      items: [{ id: 2, perPerson: null, productIds: ["218"] }],
    });
  });
});
