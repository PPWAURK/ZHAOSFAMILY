import React from "react";
import ReactTestRenderer from "react-test-renderer";

import AnnualMarketingTable from "@/features/inventory/components/AnnualMarketingTable";
import MarketingTab from "@/features/inventory/components/MarketingTab";
import { INVENTORY_COPY } from "@/features/inventory/constants/inventory-copy";
import {
  createMarketingItem,
  fetchMarketingMonth,
  saveMarketingCells,
  updateMarketingItem,
} from "@/features/inventory/services/marketingApi";
import {
  invoiceTotal,
  monthSummary,
  storeCost,
  unitPrice,
} from "@/features/inventory/utils/marketingTotals";
import { resetSaveQueues } from "@/features/inventory/utils/saveQueue";

jest.mock("@/features/inventory/services/marketingApi", () => ({
  fetchMarketingMonth: jest.fn(),
  saveMarketingCells: jest.fn(),
  createMarketingItem: jest.fn(),
  updateMarketingItem: jest.fn(),
  deleteMarketingItem: jest.fn(),
}));

jest.mock("@/features/inventory/utils/inventoryRecords", () => ({
  ...jest.requireActual("@/features/inventory/utils/inventoryRecords"),
  getParisMonth: () => "2026-05",
}));

const { act } = ReactTestRenderer;
const copy = INVENTORY_COPY.zh;
const STORES = [
  { id: 1, name: "ZHAO Louvre", storeCode: 3 },
  { id: 2, name: "ZHAO Opéra", storeCode: 4 },
];
const ITEM = {
  id: 5,
  month: "2026-05",
  name: "Affiche A5",
  priceMode: "total",
  price: 95,
  quantities: { 1: 18, 2: 20 },
};

describe("marketing totals", () => {
  test("derives the unit price from the invoice total and back", () => {
    expect(unitPrice(ITEM)).toBeCloseTo(2.5);
    expect(invoiceTotal(ITEM)).toBe(95);
    expect(invoiceTotal({ ...ITEM, priceMode: "unit", price: 0.5 })).toBe(19);
    expect(unitPrice({ ...ITEM, quantities: {} })).toBeUndefined();
  });

  test("adds the store's advertising fee to its share of the items", () => {
    expect(storeCost([ITEM], { 1: 250 }, 1)).toBeCloseTo(295);
    expect(storeCost([ITEM], {}, 2)).toBeCloseTo(50);
  });

  test("counts every invoice in the month and reports the unallocated part", () => {
    const idle = { ...ITEM, id: 6, price: 40, quantities: {} };
    expect(monthSummary([ITEM, idle], { 1: 250 })).toEqual({
      adFees: 250,
      items: 135,
      total: 385,
      unallocated: 40,
    });
  });
});

describe("MarketingTab", () => {
  beforeEach(() => {
    jest.useFakeTimers();
    fetchMarketingMonth.mockReset();
    saveMarketingCells.mockReset();
    createMarketingItem.mockReset();
    updateMarketingItem.mockReset();
    fetchMarketingMonth.mockResolvedValue({
      month: "2026-05",
      stores: STORES,
      items: [ITEM],
      adFees: { 1: 250 },
    });
    saveMarketingCells.mockResolvedValue({ success: true });
    updateMarketingItem.mockResolvedValue({ ...ITEM, priceMode: "unit", price: 3 });
  });

  afterEach(() => {
    resetSaveQueues();
    jest.useRealTimers();
  });

  async function renderTab() {
    let renderer;
    await act(async () => {
      renderer = ReactTestRenderer.create(<MarketingTab copy={copy} year={2026} />);
    });
    return renderer;
  }

  const input = (renderer, label) =>
    renderer.root.find((n) => n.type === "input" && n.props["aria-label"] === label);

  async function enter(renderer, label, value) {
    act(() => input(renderer, label).props.onChange({ target: { value } }));
    await act(async () => input(renderer, label).props.onBlur());
  }

  test("saves a quantity and a fee in one batch", async () => {
    const renderer = await renderTab();

    await enter(renderer, "Affiche A5 · ZHAO Louvre", "30");
    await enter(renderer, `${copy.marketing.adFee} · ZHAO Opéra`, "254,23");
    await act(async () => jest.advanceTimersByTime(900));

    expect(saveMarketingCells).toHaveBeenCalledTimes(1);
    expect(saveMarketingCells).toHaveBeenCalledWith({
      quantities: [{ itemId: 5, restaurantId: 1, quantity: 30 }],
      adFees: [{ month: "2026-05", restaurantId: 2, amount: 254.23 }],
    });
  });

  test("switches the item to a unit price when one is typed", async () => {
    const renderer = await renderTab();
    expect(input(renderer, `Affiche A5 · ${copy.purchases.unitHt}`).props.value).toBe("2.5");

    await enter(renderer, `Affiche A5 · ${copy.purchases.unitHt}`, "3");

    expect(updateMarketingItem).toHaveBeenCalledWith(5, { priceMode: "unit", price: 3 });
    expect(input(renderer, `Affiche A5 · ${copy.marketing.totalHt}`).props.value).toBe("114");
  });

  test("does not save an unreadable value", async () => {
    const renderer = await renderTab();

    await enter(renderer, "Affiche A5 · ZHAO Louvre", "-1");
    await act(async () => jest.advanceTimersByTime(900));

    expect(saveMarketingCells).not.toHaveBeenCalled();
  });
});

describe("annual marketing", () => {
  test("lists the year's items and totals fees and invoices", () => {
    let renderer;
    act(() => {
      renderer = ReactTestRenderer.create(
        <AnnualMarketingTable
          copy={copy}
          stores={STORES}
          data={{
            year: 2026,
            items: [
              { name: "Affiche A5", quantities: { 1: 30, 2: 5 }, totalQuantity: 35, cost: 95 },
            ],
            adFees: { 1: 250 },
          }}
        />,
      );
    });
    const text = JSON.stringify(renderer.toJSON());
    expect(text).toContain("Affiche A5");
    expect(text).toContain("345.00 €");
  });
});
