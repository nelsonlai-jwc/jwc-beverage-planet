import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { AnswerSheet, type SheetQuestion } from "@/components/exams/AnswerSheet";
import { PageHeader } from "@/components/ui/PageHeader";
import { Link } from "@/i18n/navigation";
import { signExamImages } from "@/lib/exams/media";
import { createClient } from "@/lib/supabase/server";

type Detail = {
  id: string;
  exam_id: string;
  name: string;
  attempt_no: number;
  score: number | null;
  max_score: number | null;
  tab_switches: number;
  sheet: SheetQuestion[];
};

/** One person's answer sheet, for those who run the exam. */
export default async function AttemptPage({ params }: { params: Promise<{ locale: string; id: string; attemptId: string }> }) {
  const { locale, id, attemptId } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("Exams");
  const supabase = await createClient();
  const { data } = await supabase.rpc("exam_attempt_detail", { p_attempt_id: attemptId });
  const detail = data as Detail | null;
  if (!detail || detail.exam_id !== id) notFound();
  const urls = await signExamImages(
    supabase,
    detail.sheet.flatMap((q) => (q.image_path ? [q.image_path] : [])),
  );

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-2">
        <Link href={`/exams/${id}`} className="text-sm font-semibold underline">
          ← {t("backToResults")}
        </Link>
        <PageHeader
          title={detail.name}
          note={`${t("attemptN", { n: detail.attempt_no })} · ${
            detail.score != null ? t("scoreOf", { score: Number(detail.score), max: Number(detail.max_score) }) : "—"
          }${detail.tab_switches ? ` · ${t("tabSwitches", { count: detail.tab_switches })}` : ""}`}
        />
      </div>
      <AnswerSheet sheet={detail.sheet} imageUrls={urls} />
    </div>
  );
}
