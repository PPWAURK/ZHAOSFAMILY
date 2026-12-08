import type {
  ExamReviewMaterial,
  ExamReviewMaterialViewUrl,
  UpdateExamReviewMaterialInput,
} from "@zhao/types";

import { apiClient } from "@/shared/api/api-client";

const BASE = "/exams/review-materials";

export function fetchReviewMaterials(): Promise<ExamReviewMaterial[]> {
  return apiClient.get<ExamReviewMaterial[]>(BASE);
}

/** Short-lived signed URL: candidates read the PDF online, no download link. */
export function fetchReviewMaterialViewUrl(id: number): Promise<ExamReviewMaterialViewUrl> {
  return apiClient.get<ExamReviewMaterialViewUrl>(`${BASE}/${id}/view-url`);
}

export function uploadReviewMaterial(input: {
  file: File;
  /** Omitted: the server uses the file name without its extension. */
  title?: string;
  description?: string;
}): Promise<ExamReviewMaterial> {
  const formData = new FormData();
  formData.append("file", input.file);
  if (input.title) formData.append("title", input.title);
  if (input.description) formData.append("description", input.description);
  return apiClient.upload<ExamReviewMaterial>(BASE, formData);
}

export function updateReviewMaterial(
  id: number,
  input: UpdateExamReviewMaterialInput,
): Promise<ExamReviewMaterial> {
  return apiClient.patch<ExamReviewMaterial>(`${BASE}/${id}`, input);
}

export function deleteReviewMaterial(id: number): Promise<void> {
  return apiClient.delete<void>(`${BASE}/${id}`);
}
