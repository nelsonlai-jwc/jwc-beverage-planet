import { notFound, redirect } from "next/navigation";
import { setRequestLocale } from "next-intl/server";
import { ExamTaker, type TakeAttempt } from "@/components/exams/ExamTaker";
import { signExamImages } from "@/lib/exams/media";
import { createClient } from "@/lib/supabase/server";

/** Sitting an exam: my attempt, one question at a time, with the timer. */
export default async function TakeExamPage({ params }: { params: Promise<{ locale: string; attemptId: string }> }) {
  const { locale, attemptId } = await params;
  setRequestLocale(locale);
  const supabase = await createClient();
  const { data } = await supabase.rpc("get_exam_attempt", { p_attempt_id: attemptId });
  const attempt = data as TakeAttempt | null;
  if (!attempt) notFound();
  if (attempt.submitted_at) redirect(`/${locale}/exams/${attempt.exam_id}`);

  const urls = await signExamImages(
    supabase,
    attempt.questions.flatMap((q) => (q.image_path ? [q.image_path] : [])),
    4 * 3600,
  );

  return <ExamTaker attempt={attempt} imageUrls={urls} />;
}
