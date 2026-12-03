import type { CurrentUser } from "@/lib/auth/currentUser";

/** Who runs an exam (same rule as private.can_manage_exam): its creator, the Super Admin, Managers of its outlet. */
export const canManageExam = (user: CurrentUser, exam: { created_by: string; outlet_id: string }) =>
  user.role === "ADMIN" ||
  exam.created_by === user.id ||
  (user.role === "MANAGER" && user.outlets.some((o) => o.id === exam.outlet_id));
