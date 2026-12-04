import { getOrderProductVariants } from "@/features/orders/services/orderCatalogApi";
import type { OrderProduct, QuantityMap } from "@/features/orders/types/order";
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
