import { apiClient } from "@/shared/api/api-client";
import type { UniformQuotaStatus } from "@zhao/utils";

/** Remaining uniform pieces of the signed-in user's store. */
export async function fetchUniformQuota(editOrderId?: string): Promise<UniformQuotaStatus> {
  const query = editOrderId ? `?orderId=${encodeURIComponent(editOrderId)}` : "";
  return apiClient.get<UniformQuotaStatus>(`/uniform-quota/store${query}`);
}
