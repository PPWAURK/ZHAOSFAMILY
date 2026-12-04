import { buildQuantitiesFromOrderDetail, buildUniformCart } from "@/features/orders/uniformCart";
import type { OrderDetail, OrderProduct } from "@/features/orders/orderTypes";

jest.mock("@/features/orders/orderApi", () => ({
  getOrderProductVariants: (product: OrderProduct) => product.variants,
}));

const PRODUCT = {
  id: "218",
  variants: [{ id: "218:1", price: 6 }],
} as unknown as OrderProduct;

describe("uniform cart", () => {
  test("sums a line the server split at the quota", () => {
    const order = {
      items: [
        { productId: "218", specificationSlot: 1, quantity: 2 },
        { productId: "218", specificationSlot: 1, quantity: 3 },
      ],
    } as unknown as OrderDetail;

    expect(buildQuantitiesFromOrderDetail(order)).toEqual({ "218:1": "5" });
  });

  test("builds the priced lines of the typed quantities", () => {
    expect(buildUniformCart([PRODUCT], { "218:1": "4", "999:1": "1" })).toEqual([
      { key: "218:1", productId: "218", quantity: 4, unitPrice: 6 },
    ]);
  });
});
