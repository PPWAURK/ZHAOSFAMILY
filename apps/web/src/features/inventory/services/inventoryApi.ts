import { apiClient } from "@/shared/api/api-client";
import type {
  InventoryRecordFilters,
  InventoryRecordsResponse,
} from "@/features/inventory/types/inventory";

export async function fetchRecords({
  month,
  supplierIds,
  restaurantId,
}: InventoryRecordFilters): Promise<InventoryRecordsResponse> {
  const params = new URLSearchParams();
  params.set("month", month);
  params.set("supplierIds", supplierIds.join(","));
  if (restaurantId) params.set("restaurantId", restaurantId);
  const data = await apiClient.get<InventoryRecordsResponse>(
    `/inventory/records?${params.toString()}`,
  );
  return {
    month: data?.month ?? month,
    records: Array.isArray(data?.records) ? data.records : [],
  };
}
