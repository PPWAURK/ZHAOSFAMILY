import { apiClient, buildMediaFileUrl } from "@/shared/api/api-client";
import type {
  CreateTrainingMaterialInput,
  CreateTrainingPositionInput,
  TrainingBadge,
  TrainingCourse,
  CreateTrainingTitleInput,
  TrainingMaterial,
  TrainingMaterialFilters,
  TrainingMediaUploadOptions,
  TrainingMediaUploadResult,
  TrainingMonthlyReport,
  TrainingMyTitles,
  TrainingMyBadges,
  TrainingPlan,
  TrainingPosition,
  TrainingDiagnostics,
  TrainingJobRolePosition,
  TrainingProgress,
  TrainingResolvePreview,
  TrainingStoreProgress,
  TrainingTitle,
  TrainingTitleRecipient,
  UpdateTrainingMaterialInput,
  UpdateTrainingPositionInput,
  UpdateTrainingProgressInput,
  UpsertJobRolePositionInput,
} from "@/features/training/types/training";

export async function uploadTrainingMedia(
  file: File,
  options: TrainingMediaUploadOptions = {},
): Promise<TrainingMediaUploadResult> {
  const formData = new FormData();
  formData.append("file", file);
  formData.append("folder", options.folder || "training/ALL/GENERAL");

  return apiClient.upload<TrainingMediaUploadResult>("/media/upload", formData, {
    onUploadProgress: options.onProgress
      ? (event) => {
          if (event.total) options.onProgress?.(event.loaded / event.total);
        }
      : undefined,
  });
}

export async function fetchTrainingCourse(id: string): Promise<TrainingCourse> {
  return apiClient.get<TrainingCourse>(
    `/training/courses/${encodeURIComponent(id)}`,
  );
}

export async function createTrainingMaterial(
  input: CreateTrainingMaterialInput,
): Promise<TrainingMaterial> {
  return apiClient.post<TrainingMaterial>("/training/materials", input);
}

export type TrainingMaterialDownload = {
  url: string;
  fileName: string;
  expiresAt: string;
};

export async function fetchTrainingMaterialDownload(
  id: number | string,
): Promise<TrainingMaterialDownload> {
  return apiClient.get<TrainingMaterialDownload>(
    `/training/materials/${encodeURIComponent(String(id))}/download`,
  );
}

export async function fetchTrainingMaterials(
  filters: TrainingMaterialFilters = {},
): Promise<TrainingMaterial[]> {
  const params = new URLSearchParams();

  if (filters.positionId) params.set("positionId", filters.positionId);
  if (filters.type) params.set("type", filters.type);
  if (filters.q) params.set("q", filters.q);

  const query = params.toString();
  const materials = await apiClient.get<TrainingMaterial[]>(
    query ? `/training/materials?${query}` : "/training/materials",
  );

  return Array.isArray(materials) ? materials : [];
}

export async function fetchTrainingMaterial(id: string): Promise<TrainingMaterial> {
  return apiClient.get<TrainingMaterial>(
    `/training/materials/${encodeURIComponent(id)}`,
  );
}

export async function updateTrainingMaterial(
  id: string,
  input: UpdateTrainingMaterialInput,
): Promise<TrainingMaterial> {
  return apiClient.patch<TrainingMaterial>(
    `/training/materials/${encodeURIComponent(id)}`,
    input,
  );
}

export async function deleteTrainingMaterial(id: string): Promise<unknown> {
  return apiClient.delete(`/training/materials/${encodeURIComponent(id)}`);
}

export async function fetchTrainingProgress(): Promise<TrainingProgress[]> {
  const progress = await apiClient.get<TrainingProgress[]>("/training/progress");

  return Array.isArray(progress) ? progress : [];
}

export async function fetchTrainingMyPlan(): Promise<TrainingPlan> {
  return apiClient.get<TrainingPlan>("/training/my-plan");
}

export async function fetchTrainingMyBadges(): Promise<TrainingMyBadges> {
  return apiClient.get<TrainingMyBadges>("/training/badges/my");
}

export async function fetchTrainingMyTitles(): Promise<TrainingMyTitles> {
  return apiClient.get<TrainingMyTitles>("/training/my-titles");
}

export async function equipTrainingTitle(
  code: string | null,
): Promise<TrainingMyTitles> {
  return apiClient.put<TrainingMyTitles>("/training/my-titles/equipped", {
    code,
  });
}

export async function fetchTrainingBadges(): Promise<TrainingBadge[]> {
  const badges = await apiClient.get<TrainingBadge[]>("/training/badges");

  return Array.isArray(badges) ? badges : [];
}

export async function fetchTrainingTitles(): Promise<TrainingTitle[]> {
  const titles = await apiClient.get<TrainingTitle[]>("/training/titles");

  return Array.isArray(titles) ? titles : [];
}

export async function createTrainingTitle(
  input: CreateTrainingTitleInput,
): Promise<TrainingTitle> {
  return apiClient.post<TrainingTitle>("/training/titles", input);
}

export async function fetchTrainingTitleRecipients(): Promise<
  TrainingTitleRecipient[]
> {
  const recipients = await apiClient.get<TrainingTitleRecipient[]>(
    "/training/titles/recipients",
  );

  return Array.isArray(recipients) ? recipients : [];
}

export async function assignTrainingTitle(
  code: string,
  userId: number | string,
): Promise<TrainingTitle> {
  return apiClient.post<TrainingTitle>(
    `/training/titles/${encodeURIComponent(code)}/users/${encodeURIComponent(
      String(userId),
    )}`,
    {},
  );
}

export async function revokeTrainingTitle(
  code: string,
  userId: number | string,
): Promise<{ message: string }> {
  return apiClient.delete<{ message: string }>(
    `/training/titles/${encodeURIComponent(code)}/users/${encodeURIComponent(
      String(userId),
    )}`,
  );
}

export async function updateTrainingBadgeRequirements(
  code: string,
  materialIds: number[],
): Promise<TrainingBadge> {
  return apiClient.put<TrainingBadge>(
    `/training/badges/${encodeURIComponent(code)}/requirements`,
    { materialIds },
  );
}

export async function fetchTrainingStoreProgress(): Promise<TrainingStoreProgress> {
  return apiClient.get<TrainingStoreProgress>("/training/store-progress");
}

export async function fetchTrainingMonthlyReport(options: {
  month?: string;
  restaurantId?: number | string;
} = {}): Promise<TrainingMonthlyReport> {
  const params = new URLSearchParams();

  if (options.month) params.set("month", options.month);
  if (options.restaurantId !== undefined && options.restaurantId !== "") {
    params.set("restaurantId", String(options.restaurantId));
  }

  const query = params.toString();

  return apiClient.get<TrainingMonthlyReport>(
    query ? `/training/reports/monthly?${query}` : "/training/reports/monthly",
  );
}

export async function updateTrainingProgress(
  id: string,
  input: UpdateTrainingProgressInput,
): Promise<TrainingProgress> {
  return apiClient.patch<TrainingProgress>(
    `/training/materials/${encodeURIComponent(id)}/progress`,
    input,
  );
}

export async function fetchTrainingPositions(): Promise<TrainingPosition[]> {
  const positions = await apiClient.get<TrainingPosition[]>("/training/positions");

  return Array.isArray(positions) ? positions : [];
}

export async function fetchManagedTrainingPositions(): Promise<TrainingPosition[]> {
  const positions = await apiClient.get<TrainingPosition[]>(
    "/training/positions/manage",
  );

  return Array.isArray(positions) ? positions : [];
}

export async function createTrainingPosition(
  input: CreateTrainingPositionInput,
): Promise<TrainingPosition> {
  return apiClient.post<TrainingPosition>("/training/positions", input);
}

export async function updateTrainingPosition(
  code: string,
  input: UpdateTrainingPositionInput,
): Promise<TrainingPosition> {
  return apiClient.patch<TrainingPosition>(
    `/training/positions/${encodeURIComponent(code)}`,
    input,
  );
}

export async function deleteTrainingPosition(code: string): Promise<unknown> {
  return apiClient.delete(`/training/positions/${encodeURIComponent(code)}`);
}

export async function fetchJobRolePositions(): Promise<TrainingJobRolePosition[]> {
  const rows = await apiClient.get<TrainingJobRolePosition[]>(
    "/training/job-role-positions",
  );

  return Array.isArray(rows) ? rows : [];
}

export async function upsertJobRolePosition(
  jobRole: string,
  input: UpsertJobRolePositionInput,
): Promise<TrainingJobRolePosition> {
  return apiClient.put<TrainingJobRolePosition>(
    `/training/job-role-positions/${encodeURIComponent(jobRole)}`,
    input,
  );
}

export async function deleteJobRolePosition(jobRole: string): Promise<unknown> {
  return apiClient.delete(
    `/training/job-role-positions/${encodeURIComponent(jobRole)}`,
  );
}

export async function fetchTrainingResolvePreview(
  jobRole: string,
): Promise<TrainingResolvePreview> {
  return apiClient.get<TrainingResolvePreview>(
    `/training/resolve-preview?jobRole=${encodeURIComponent(jobRole)}`,
  );
}

export async function fetchTrainingDiagnostics(): Promise<TrainingDiagnostics> {
  return apiClient.get<TrainingDiagnostics>("/training/diagnostics");
}

export function getTrainingMediaUrl(objectKey: string): string {
  return buildMediaFileUrl(objectKey);
}
