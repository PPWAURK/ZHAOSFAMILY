import { getOrderProductVariants } from "@/features/orders/orderApi";
import type { OrderDetail, OrderProduct, QuantityMap } from "@/features/orders/orderTypes";
import type { UniformCartLine } from "@zhao/utils";

/** Cart lines in the order they are submitted (see buildCreateOrderItems). */
export function buildUniformCart(
  products: OrderProduct[],
  quantities: QuantityMap,
): UniformCartLine[] {
  const variants = new Map(
    products.flatMap((product) =>
      getOrderProductVariants(product).map(
        (variant) => [variant.id, { productId: product.id, price: variant.price }] as const,
      ),
    ),
  );

  return Object.entries(quantities).flatMap(([key, quantity]) => {
    const variant = variants.get(key);
    if (!variant) return [];

    return [
      {
        key,
        productId: variant.productId,
        quantity: Number(quantity) || 0,
        unitPrice: variant.price,
      },
    ];
  });
}

/** Typed quantities of a saved order; a line split at the quota is summed. */
export function buildQuantitiesFromOrderDetail(order: OrderDetail): QuantityMap {
  return order.items.reduce<QuantityMap>((quantities, item) => {
    const key = `${item.productId}:${item.specificationSlot ?? 1}`;

    return { ...quantities, [key]: String((Number(quantities[key]) || 0) + item.quantity) };
  }, {});
}
