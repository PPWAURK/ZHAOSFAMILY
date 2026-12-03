import { apiClient } from "@/shared/api/api-client";
import type {
  AdjustmentResult,
  CreatePurchaseInput,
  OverviewResult,
  PurchaseItem,
  SavedCellsResult,
  WithdrawalCellInput,
  WithdrawalsResult,
} from "@/features/inventory/types/bureau";

const BASE = "/inventory/bureau";

function yearQuery(supplierId: number, year: number): string {
  return `supplierId=${supplierId}&year=${year}`;
}

export function fetchOverview(supplierId: number, year: number): Promise<OverviewResult> {
  return apiClient.get<OverviewResult>(`${BASE}/overview?${yearQuery(supplierId, year)}`);
}

export function fetchWithdrawals(
  supplierId: number,
  year: number,
): Promise<WithdrawalsResult> {
  return apiClient.get<WithdrawalsResult>(
    `${BASE}/withdrawals?${yearQuery(supplierId, year)}`,
  );
}

export function saveWithdrawalCells(
  supplierId: number,
  cells: WithdrawalCellInput[],
): Promise<SavedCellsResult> {
  return apiClient.put<SavedCellsResult>(`${BASE}/withdrawals`, { supplierId, cells });
}

export async function fetchPurchases(
  supplierId: number,
  year: number,
  productId?: string,
): Promise<PurchaseItem[]> {
  const product = productId ? `&productId=${encodeURIComponent(productId)}` : "";
  const data = await apiClient.get<PurchaseItem[]>(
    `${BASE}/purchases?${yearQuery(supplierId, year)}${product}`,
  );
  return Array.isArray(data) ? data : [];
}

export function createPurchase(input: CreatePurchaseInput): Promise<PurchaseItem> {
  return apiClient.post<PurchaseItem>(`${BASE}/purchases`, input);
}

export function deletePurchase(id: string): Promise<{ success: true; id: string }> {
  return apiClient.delete<{ success: true; id: string }>(
    `${BASE}/purchases/${encodeURIComponent(id)}`,
  );
}

export function createAdjustment(input: {
  productId: number;
  countedQuantity: number;
  note?: string;
}): Promise<AdjustmentResult> {
  return apiClient.post<AdjustmentResult>(`${BASE}/adjustments`, input);
}
