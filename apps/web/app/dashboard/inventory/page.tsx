"use client";

import { Suspense, useCallback } from "react";
import { useRouter, useSearchParams } from "next/navigation";

import {
  INVENTORY_TABS,
  OFFICE_SUPPLIER_IDS,
  ZHAO_BUREAU_SUPPLIER_ID,
} from "@/features/inventory/constants/inventory-copy";
import InventoryPage from "@/features/inventory/pages/InventoryPage";
import type { InventoryTab, OfficeSupplierId } from "@/features/inventory/types/bureau";

function parseSupplier(raw: string | null): OfficeSupplierId {
  const id = Number(raw);
  return OFFICE_SUPPLIER_IDS.find((s) => s === id) ?? ZHAO_BUREAU_SUPPLIER_ID;
}

function parseTab(raw: string | null): InventoryTab {
  return INVENTORY_TABS.find((tab) => tab === raw) ?? "overview";
}

/** Supplier and tab live in the URL (?supplierId=&tab=) so views can be shared. */
function InventoryRouter() {
  const params = useSearchParams();
  const router = useRouter();
  const navigate = useCallback(
    (supplierId: OfficeSupplierId, tab: InventoryTab) => {
      router.replace(`/dashboard/inventory?supplierId=${supplierId}&tab=${tab}`);
    },
    [router],
  );
  return (
    <InventoryPage
      supplierId={parseSupplier(params.get("supplierId"))}
      tab={parseTab(params.get("tab"))}
      onNavigate={navigate}
    />
  );
}

export default function Page() {
  return (
    <Suspense fallback={null}>
      <InventoryRouter />
    </Suspense>
  );
}
