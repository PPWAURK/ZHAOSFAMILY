import { EXAM_PERMISSIONS } from '../../auth/permissions';

const EXAMINER_PERMISSIONS: readonly string[] = Object.values(EXAM_PERMISSIONS);

export type ExamAccessRule = {
  isRestricted: boolean;
  allowedRoleIds: readonly number[];
};

/**
 * Whether a user may take exams. Unrestricted means everyone; otherwise the
 * user needs an exam permission (examiners always pass) or one allowed role.
 */
export function canTakeExams(
  permissions: readonly string[],
  userRoleIds: readonly number[],
  rule: ExamAccessRule,
): boolean {
  if (!rule.isRestricted) return true;
  if (permissions.some((p) => EXAMINER_PERMISSIONS.includes(p))) return true;
  return userRoleIds.some((id) => rule.allowedRoleIds.includes(id));
}
