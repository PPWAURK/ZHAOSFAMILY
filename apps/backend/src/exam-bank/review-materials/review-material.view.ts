import type { ExamReviewMaterial } from '@prisma/client';

export type ReviewMaterialView = {
  id: number;
  title: string;
  description: string | null;
  originalName: string;
  sizeBytes: number;
  createdAt: string;
  updatedAt: string;
};

export type ReviewMaterialViewUrl = {
  url: string;
  expiresInSeconds: number;
};

/** Never exposes the bucket or object key: files are read via signed URLs. */
export function toReviewMaterialView(
  row: ExamReviewMaterial,
): ReviewMaterialView {
  return {
    id: row.id,
    title: row.title,
    description: row.description,
    originalName: row.originalName,
    sizeBytes: row.sizeBytes,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}
