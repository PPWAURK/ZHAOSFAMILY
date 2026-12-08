import { EXAM_PERMISSIONS } from '../../auth/permissions';

const ONLINE_EXAM_PERMISSIONS: readonly string[] =
  Object.values(EXAM_PERMISSIONS);

/**
 * Whether a user may enter online exams and review materials: exam candidates
 * (exam.online.take), examiners and question-bank admins (any exam permission).
 */
export function canTakeExams(permissions: readonly string[]): boolean {
  return permissions.some((p) => ONLINE_EXAM_PERMISSIONS.includes(p));
}
