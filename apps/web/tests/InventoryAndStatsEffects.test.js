import React from "react";
import ReactTestRenderer from "react-test-renderer";
import InventoryPage from "@/features/inventory/pages/InventoryPage";
import OrderStatsPage from "@/features/order-history/pages/OrderStatsPage";
import { fetchOverview } from "@/features/inventory/services/bureauInventoryApi";
import { fetchRestaurants } from "@/features/stores/services/restaurantsApi";
import { fetchProductOrderStats } from "@/features/orders/services/ordersApi";

jest.mock("motion/react", () => {
  const React = require("react");
  return {
    motion: new Proxy(
      {},
      {
        get:
          (_target, element) =>
          ({ children, ...props }) =>
            React.createElement(element, props, children),
      },
    ),
  };
});

jest.mock("next/link", () => {
  const React = require("react");
  return {
    __esModule: true,
    default: ({ children, ...props }) => React.createElement("a", props, children),
  };
});

jest.mock("@/features/dashboard/components/Sidebar", () => ({
  __esModule: true,
  default: () => null,
}));

jest.mock("@/shared/hooks/usePreferredLanguage", () => ({
  usePreferredLanguage: () => ["zh", jest.fn()],
}));

jest.mock("@/features/inventory/services/bureauInventoryApi", () => ({
  fetchOverview: jest.fn(),
}));

jest.mock("@/features/stores/services/restaurantsApi", () => ({
  fetchRestaurants: jest.fn(),
}));

jest.mock("@/features/orders/services/ordersApi", () => ({
  fetchProductOrderStats: jest.fn(),
}));

beforeEach(() => {
  jest.clearAllMocks();
  fetchOverview.mockResolvedValue({ supplierId: 8, year: 2026, lines: [] });
  fetchRestaurants.mockResolvedValue([]);
  fetchProductOrderStats.mockRejectedValue(new Error("offline"));
});

async function renderPage(page) {
  let renderer;
  await ReactTestRenderer.act(async () => {
    renderer = ReactTestRenderer.create(page);
    await Promise.resolve();
  });
  ReactTestRenderer.act(() => renderer.unmount());
}

test("starts inventory and order statistics loading effects", async () => {
  await renderPage(<InventoryPage supplierId={6} tab="overview" onNavigate={jest.fn()} />);
  await renderPage(<OrderStatsPage />);

  expect(fetchOverview).toHaveBeenCalledWith(6, expect.any(Number));
  expect(fetchProductOrderStats).toHaveBeenCalledTimes(1);
});
