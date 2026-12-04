import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { fetchUniformQuota } from "@/features/orders/orderApi";
import type { OrderProduct, QuantityMap } from "@/features/orders/orderTypes";
import { buildUniformCart } from "@/features/orders/uniformCart";
import { previewUniformCart, type UniformCartPreview, type UniformQuotaStatus } from "@zhao/utils";

/** Uniforms are ordered from ZHAO Bureau only. */
const UNIFORM_SUPPLIER_ID = "8";

export const UNIFORM_QUOTA_QUERY_KEY = ["orders", "uniform-quota"] as const;

export type UniformQuotaView = {
  status: UniformQuotaStatus | null;
  preview: UniformCartPreview;
  failed: boolean;
};

type Options = {
  isActive: boolean;
  supplierId: string;
  /** Order being edited: its own pieces are not counted. */
  editOrderId: number | string | undefined;
  products: OrderProduct[];
  quantities: QuantityMap;
};

export function useUniformQuota(options: Options): UniformQuotaView {
  const { isActive, supplierId, editOrderId, products, quantities } = options;
  const isUniformSupplier = supplierId === UNIFORM_SUPPLIER_ID;
  const query = useQuery({
    enabled: isActive && isUniformSupplier,
    queryFn: () => fetchUniformQuota(editOrderId),
    queryKey: [...UNIFORM_QUOTA_QUERY_KEY, String(editOrderId ?? "new")],
    staleTime: 0,
  });
  const status = isUniformSupplier ? (query.data ?? null) : null;
  const preview = useMemo(
    () => previewUniformCart(buildUniformCart(products, quantities), status),
    [products, quantities, status],
  );

  return { status, preview, failed: isUniformSupplier && query.isError };
}
