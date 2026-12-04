"use client";

import { useEffect, useMemo, useState } from "react";

import { buildUniformCart } from "@/features/orders/services/uniformCart";
import { fetchUniformQuota } from "@/features/orders/services/uniformQuotaApi";
import type { OrderProduct, QuantityMap } from "@/features/orders/types/order";
import { previewUniformCart, type UniformQuotaStatus } from "@zhao/utils";

/** Uniforms are ordered from ZHAO Bureau only. */
const UNIFORM_SUPPLIER_ID = "8";

type Options = {
  supplierId: string | null;
  products: OrderProduct[];
  quantities: QuantityMap;
  editOrderId: string;
  /** Changes after each saved order so the remainder is read again. */
  version: string;
};

export function useUniformQuota(options: Options) {
  const { supplierId, products, quantities, editOrderId, version } = options;
  const [status, setStatus] = useState<UniformQuotaStatus | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let isCancelled = false;
    setStatus(null);
    setFailed(false);
    if (String(supplierId) !== UNIFORM_SUPPLIER_ID) return undefined;

    fetchUniformQuota(editOrderId)
      .then((next) => {
        if (!isCancelled) setStatus(next);
      })
      .catch(() => {
        if (!isCancelled) setFailed(true);
      });
    return () => {
      isCancelled = true;
    };
  }, [supplierId, editOrderId, version]);

  const preview = useMemo(
    () => previewUniformCart(buildUniformCart(products, quantities), status),
    [products, quantities, status],
  );

  return { status, preview, failed };
}

export type UniformQuotaView = ReturnType<typeof useUniformQuota>;
