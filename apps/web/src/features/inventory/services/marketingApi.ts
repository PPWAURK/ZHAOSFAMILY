import type {
  MarketingCellsInput,
  MarketingItem,
  MarketingMonth,
  MarketingYear,
  PriceMode,
} from "@/features/inventory/types/marketing";
import { apiClient } from "@/shared/api/api-client";

const BASE = "/inventory/bureau/marketing";

export function fetchMarketingMonth(month: string): Promise<MarketingMonth> {
  return apiClient.get<MarketingMonth>(`${BASE}?month=${encodeURIComponent(month)}`);
}

export function fetchMarketingYear(year: number): Promise<MarketingYear> {
  return apiClient.get<MarketingYear>(`${BASE}/year?year=${year}`);
}

export function saveMarketingCells(input: MarketingCellsInput): Promise<{ success: true }> {
  return apiClient.put<{ success: true }>(`${BASE}/cells`, input);
}

export function createMarketingItem(input: {
  month: string;
  name: string;
}): Promise<MarketingItem> {
  return apiClient.post<MarketingItem>(`${BASE}/items`, input);
}

export function updateMarketingItem(
  id: number,
  input: { priceMode: PriceMode; price: number | null },
): Promise<MarketingItem> {
  return apiClient.patch<MarketingItem>(`${BASE}/items/${id}`, input);
}

export function deleteMarketingItem(id: number): Promise<{ success: true; id: number }> {
  return apiClient.delete<{ success: true; id: number }>(`${BASE}/items/${id}`);
}
