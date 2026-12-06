import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { ExamResults, type Results } from "@/components/exams/ExamResults";
import { MyResult, type MyResultData } from "@/components/exams/MyResult";
import { PageHeader } from "@/components/ui/PageHeader";
import { Link } from "@/i18n/navigation";
import { getCurrentUser } from "@/lib/auth/currentUser";
import { canManageExam } from "@/lib/exams/access";
import { signExamImages } from "@/lib/exams/media";
import { createClient } from "@/lib/supabase/server";

/** Results: everyone's for those who run the exam; my own for staff. */
export default async function ExamPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string; id: string }>;
  searchParams: Promise<{ submitted?: string }>;
}) {
  const { locale, id } = await params;
  const { submitted } = await searchParams;
  setRequestLocale(locale);
  const t = await getTranslations("Exams");
  const user = await getCurrentUser();
  if (!user) return null;
  const supabase = await createClient();
  const { data: exam } = await supabase
    .from("exams")
    .select("id, title, outlet_id, created_by, status, closes_at, closed_at")
    .eq("id", id)
    .maybeSingle();
  if (!exam) notFound();
  const manager = canManageExam(user, exam);

  const [{ data: results }, { data: mine }, { count: started }] = await Promise.all([
    manager ? supabase.rpc("exam_results", { p_exam_id: id }) : Promise.resolve({ data: null }),
    supabase.rpc("my_exam_result", { p_exam_id: id }),
    manager
      ? supabase.from("exam_attempts").select("id", { count: "exact", head: true }).eq("exam_id", id)
      : Promise.resolve({ count: 0 }),
  ]);
  const my = mine as MyResultData | null;
  if (!manager && !my) notFound();
  const urls = await signExamImages(
    supabase,
    (my?.sheet ?? []).flatMap((q) => (q.image_path ? [q.image_path] : [])),
  );
  const open = exam.status === "PUBLISHED" && !exam.closed_at && !!exam.closes_at && new Date(exam.closes_at) > new Date();
  const outlet = user.outlets.find((o) => o.id === exam.outlet_id)?.name ?? my?.outlet ?? "";

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-2">
        <Link href="/exams" className="text-sm font-semibold underline">
          ← {t("back")}
        </Link>
        <PageHeader title={exam.title} note={outlet} />
      </div>
      {manager && exam.status === "DRAFT" ? (
        <p className="rounded-[20px] bg-white p-4 text-sm">
          {t("draftNotPublished")}{" "}
          <Link href={`/exams/${id}/edit`} className="font-semibold underline">
            {t("editQuestions")}
          </Link>
        </p>
      ) : (
        manager &&
        results && (
          <ExamResults
            examId={id}
            outletId={exam.outlet_id}
            open={open}
            closesAt={exam.closes_at}
            started={(started ?? 0) > 0}
            results={results as unknown as Results}
          />
        )
      )}
      {my && my.attempts.length > 0 && (
        <section className="flex flex-col gap-2">
          {manager && <h2 className="text-lg font-semibold">{t("myResult")}</h2>}
          <MyResult result={my} imageUrls={urls} justSubmitted={submitted === "1"} />
        </section>
      )}
    </div>
  );
}
