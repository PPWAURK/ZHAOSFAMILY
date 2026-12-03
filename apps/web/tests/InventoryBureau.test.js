import React from "react";
import ReactTestRenderer from "react-test-renderer";

import WithdrawalsTab from "@/features/inventory/components/WithdrawalsTab";
import { INVENTORY_COPY } from "@/features/inventory/constants/inventory-copy";
import { INVENTORY_RECORDS_COPY } from "@/features/inventory/constants/inventory-records-copy";
import {
  fetchWithdrawals,
  saveWithdrawalCells,
} from "@/features/inventory/services/bureauInventoryApi";
import { afterCellSaves, resetCellSaveQueues } from "@/features/inventory/utils/cellSaveQueue";
import {
  annualTotals,
  cellKey,
  indexCells,
  mergeCells,
  monthsUntil,
  parseCellInput,
  sumCells,
} from "@/features/inventory/utils/withdrawalMatrix";

jest.mock("@/features/inventory/services/bureauInventoryApi", () => ({
  fetchWithdrawals: jest.fn(),
  saveWithdrawalCells: jest.fn(),
}));

jest.mock("@/features/inventory/utils/inventoryRecords", () => ({
  ...jest.requireActual("@/features/inventory/utils/inventoryRecords"),
  getParisMonth: () => "2026-04",
}));

const { act } = ReactTestRenderer;

const CELL = {
  productId: "219",
  restaurantId: 7,
  month: "2026-04",
  platform: 16,
  manual: 0,
  extra: -2,
};

describe("withdrawal matrix utils", () => {
  test("totals cells by row, column and year", () => {
    const index = indexCells([
      CELL,
      { ...CELL, restaurantId: 3, platform: 0, extra: 5 },
      { ...CELL, month: "2026-05", platform: 1, extra: 0 },
    ]);
    expect(sumCells(index, (c) => c.month === "2026-04")).toBe(19);
    expect(sumCells(index, (c) => c.restaurantId === 7)).toBe(15);
    expect(annualTotals([...index.values()]).get("219:7")).toBe(15);
  });

  test("merges saved cells without dropping the others", () => {
    const index = indexCells([CELL, { ...CELL, restaurantId: 3 }]);
    const merged = mergeCells(index, [{ ...CELL, extra: 0 }]);
    expect(merged.get(cellKey("219", 7, "2026-04")).extra).toBe(0);
    expect(merged.size).toBe(2);
  });

  test("lists months up to the current one and parses typed values", () => {
    expect(monthsUntil(2026, "2026-03")).toEqual(["2026-01", "2026-02", "2026-03"]);
    expect(parseCellInput("")).toBe(0);
    expect(parseCellInput(" 12 ")).toBe(12);
    expect(parseCellInput("1.5")).toBeNull();
    expect(parseCellInput("-3")).toBeNull();
  });

  test("keeps the trilingual copy keys aligned", () => {
    const keys = (lang) => JSON.stringify(Object.keys(INVENTORY_COPY[lang]));
    expect(keys("en")).toBe(keys("zh"));
    expect(keys("fr")).toBe(keys("zh"));
    expect(Object.keys(INVENTORY_RECORDS_COPY.fr.sources).sort()).toEqual(
      Object.keys(INVENTORY_RECORDS_COPY.zh.sources).sort(),
    );
  });
});

describe("WithdrawalsTab autosave", () => {
  beforeEach(() => {
    jest.useFakeTimers();
    jest.clearAllMocks();
    fetchWithdrawals.mockResolvedValue({
      supplierId: 8,
      year: 2026,
      products: [
        {
          id: "219",
          nameCn: "工服T恤",
          designationFr: "T-shirt",
          unit: "Taille L",
          isActive: true,
        },
      ],
      stores: [
        { id: 3, name: "ZHAO Louvre", storeCode: 3 },
        { id: 7, name: "ZHAO SGDP", storeCode: 7 },
      ],
      cells: [CELL],
    });
    saveWithdrawalCells.mockImplementation((_supplierId, cells) =>
      Promise.resolve({
        cells: cells.map((c) => ({ ...c, productId: String(c.productId), platform: 0, manual: 0 })),
        stockByProductId: {},
      }),
    );
  });

  afterEach(() => {
    resetCellSaveQueues();
    jest.useRealTimers();
  });

  async function renderTab() {
    let renderer;
    await act(async () => {
      renderer = ReactTestRenderer.create(
        <WithdrawalsTab copy={INVENTORY_COPY.zh} lang="zh" supplierId={8} year={2026} />,
      );
    });
    return renderer;
  }

  function typeInto(input, value) {
    act(() => input.props.onChange({ target: { value } }));
    act(() => input.props.onBlur());
  }

  test("shows the cell total and saves edits in one batch with extra = total − platform", async () => {
    const renderer = await renderTab();
    const inputs = renderer.root.findAllByType("input");
    const [louvre, sgdp] = inputs;
    expect(sgdp.props.value).toBe("14");

    typeInto(sgdp, "20");
    typeInto(louvre, "3");
    expect(saveWithdrawalCells).not.toHaveBeenCalled();

    await act(async () => {
      jest.advanceTimersByTime(800);
    });

    expect(saveWithdrawalCells).toHaveBeenCalledTimes(1);
    expect(saveWithdrawalCells).toHaveBeenCalledWith(8, [
      { productId: 219, restaurantId: 7, month: "2026-04", extra: 4 },
      { productId: 219, restaurantId: 3, month: "2026-04", extra: 3 },
    ]);
    act(() => renderer.unmount());
  });

  test("does not save invalid input", async () => {
    const renderer = await renderTab();
    const [louvre] = renderer.root.findAllByType("input");
    typeInto(louvre, "abc");
    await act(async () => {
      jest.advanceTimersByTime(1000);
    });
    expect(saveWithdrawalCells).not.toHaveBeenCalled();
    act(() => renderer.unmount());
  });

  test("sends an edit at once when the tab is left before the batch delay", async () => {
    const renderer = await renderTab();
    const [louvre] = renderer.root.findAllByType("input");
    typeInto(louvre, "3");

    await act(async () => renderer.unmount());

    expect(saveWithdrawalCells).toHaveBeenCalledWith(8, [
      { productId: 219, restaurantId: 3, month: "2026-04", extra: 3 },
    ]);
  });

  test("makes the next view wait for a save that is still running", async () => {
    let finish;
    saveWithdrawalCells.mockImplementation(
      () => new Promise((resolve) => (finish = () => resolve({ cells: [], stockByProductId: {} }))),
    );
    const renderer = await renderTab();
    typeInto(renderer.root.findAllByType("input")[0], "3");
    await act(async () => renderer.unmount());
    const load = jest.fn(() => Promise.resolve("fresh"));

    const result = afterCellSaves(load);
    await Promise.resolve();
    expect(load).not.toHaveBeenCalled();
    finish();

    await expect(result).resolves.toBe("fresh");
  });

  test("keeps a failed edit after leaving, and a newer value replaces it", async () => {
    saveWithdrawalCells.mockRejectedValueOnce(new Error("offline"));
    const first = await renderTab();
    typeInto(first.root.findAllByType("input")[0], "3");
    await act(async () => first.unmount());
    saveWithdrawalCells.mockRejectedValueOnce(new Error("offline"));

    const second = await renderTab();
    typeInto(second.root.findAllByType("input")[0], "5");
    await act(async () => {
      jest.advanceTimersByTime(800);
    });
    await act(async () => {
      jest.advanceTimersByTime(5000);
    });

    const sent = saveWithdrawalCells.mock.calls.map(([, cells]) => cells[0].extra);
    expect(sent[0]).toBe(3);
    expect(sent[sent.length - 1]).toBe(5);
    expect(sent.slice(sent.indexOf(5))).not.toContain(3);
    await act(async () => second.unmount());
  });
});
