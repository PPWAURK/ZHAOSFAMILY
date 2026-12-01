import type { ExamAccessSettings, ExamAccessSettingsInput } from "@zhao/types";

import { apiClient } from "@/shared/api/api-client";

const BASE = "/exam-bank/access";

export function fetchExamAccess(): Promise<ExamAccessSettings> {
  return apiClient.get<ExamAccessSettings>(BASE);
}

export function updateExamAccess(input: ExamAccessSettingsInput): Promise<ExamAccessSettings> {
  return apiClient.put<ExamAccessSettings>(BASE, input);
}
