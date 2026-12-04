import type { UniformOverview, UniformRulesInput } from "@/features/inventory/types/uniforms";
import { apiClient } from "@/shared/api/api-client";

const BASE = "/inventory/bureau/uniforms";

export function fetchUniformOverview(year: number): Promise<UniformOverview> {
  return apiClient.get<UniformOverview>(`${BASE}?year=${year}`);
}

export function saveUniformRules(input: UniformRulesInput): Promise<{ success: true }> {
  return apiClient.put<{ success: true }>(`${BASE}/rules`, input);
}

export function saveUniformHeadcount(input: {
  restaurantId: number;
  headcount: number | null;
}): Promise<{ success: true }> {
  return apiClient.put<{ success: true }>(`${BASE}/headcounts`, input);
}
