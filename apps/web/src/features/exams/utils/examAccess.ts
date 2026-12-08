export type ExamPermission =
  | "exam.bank.manage"
  | "exam.result.view"
  | "exam.session.manage"
  | "exam.online.take";

const ONLINE_EXAM_PERMISSIONS: readonly ExamPermission[] = [
  "exam.online.take",
  "exam.session.manage",
  "exam.bank.manage",
  "exam.result.view",
];

export function hasExamPermission(
  user: { permissions?: string[] } | null | undefined,
  permission: ExamPermission,
): boolean {
  return Boolean(user?.permissions?.includes(permission));
}

/** Examiners run sessions; question-bank admins can run and see every session. */
export function canRunSessions(user: { permissions?: string[] } | null | undefined): boolean {
  return (
    hasExamPermission(user, "exam.session.manage") || hasExamPermission(user, "exam.bank.manage")
  );
}

/** Exam candidates, examiners and question-bank admins may enter online exams. */
export function canTakeOnlineExams(user: { permissions?: string[] } | null | undefined): boolean {
  return ONLINE_EXAM_PERMISSIONS.some((permission) => hasExamPermission(user, permission));
}
