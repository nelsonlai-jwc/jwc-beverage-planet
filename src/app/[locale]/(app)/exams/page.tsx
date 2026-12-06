import { getTranslations, setRequestLocale } from "next-intl/server";
import { ExamList, type MyExam, type RunExam } from "@/components/exams/ExamList";
import { PageHeader } from "@/components/ui/PageHeader";
import { getCurrentUser } from "@/lib/auth/currentUser";
import { createClient } from "@/lib/supabase/server";

/** Exams: the ones I sit, and (Managers / Admins) the ones I run. */
export default async function ExamsPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("Exams");
  const user = await getCurrentUser();
  if (!user) return null;
  const supabase = await createClient();
  const canCreate = user.role !== "BARISTA";

  const [{ data: mine }, { data: exams }] = await Promise.all([
    supabase.rpc("my_exams"),
    canCreate
      ? supabase
          .from("exams")
          .select("id, title, outlet_id, status, closes_at, closed_at, created_at, created_by")
          .order("created_at", { ascending: false })
          .limit(100)
      : Promise.resolve({ data: [] as never[] }),
  ]);
  const ids = (exams ?? []).map((e) => e.id);
  const [{ data: invitees }, { data: attempts }, { data: creators }] = ids.length
    ? await Promise.all([
        supabase.from("exam_invitees").select("exam_id").in("exam_id", ids),
        supabase.from("exam_attempts").select("exam_id, user_id, submitted_at").in("exam_id", ids),
        supabase.from("profiles").select("id, full_name").in("id", [...new Set((exams ?? []).map((e) => e.created_by))]),
      ])
    : [{ data: [] }, { data: [] }, { data: [] }];
  const outletName = new Map(user.outlets.map((o) => [o.id, o.name]));
  const now = Date.now();

  const run: RunExam[] = (exams ?? []).map((e) => ({
    id: e.id,
    title: e.title,
    outlet: outletName.get(e.outlet_id) ?? "—",
    status:
      e.status === "DRAFT"
        ? "DRAFT"
        : e.closed_at || (e.closes_at && new Date(e.closes_at).getTime() <= now)
          ? "CLOSED"
          : "OPEN",
    closesAt: e.closes_at,
    createdAt: e.created_at,
    createdBy: (creators ?? []).find((c) => c.id === e.created_by)?.full_name ?? "—",
    invited: (invitees ?? []).filter((i) => i.exam_id === e.id).length,
    done: new Set((attempts ?? []).filter((a) => a.exam_id === e.id && a.submitted_at).map((a) => a.user_id)).size,
    sat: new Set((attempts ?? []).filter((a) => a.exam_id === e.id).map((a) => a.user_id)).size,
    // Same rule as private.can_delete_exam.
    canDelete:
      user.role === "ADMIN" ||
      e.created_by === user.id ||
      (user.outlets.some((o) => o.id === e.outlet_id) && (user.outletAdmin || e.status === "DRAFT")),
  }));

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title={t("title")} note={t("note")} />
      <ExamList mine={(mine as MyExam[] | null) ?? []} run={run} canCreate={canCreate} />
    </div>
  );
}
