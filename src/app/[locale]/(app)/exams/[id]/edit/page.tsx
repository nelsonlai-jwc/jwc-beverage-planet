import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { ExamEditor, type EditorExam, type EditorQuestion } from "@/components/exams/ExamEditor";
import { PageHeader } from "@/components/ui/PageHeader";
import { getCurrentUser } from "@/lib/auth/currentUser";
import { canManageExam } from "@/lib/exams/access";
import { signExamImages } from "@/lib/exams/media";
import { QUESTION_COLUMNS, type ExamQuestion } from "@/lib/exams/types";
import { loadRecipes } from "@/lib/menus/recipes";
import { signPhotos } from "@/lib/recipes/data";
import { createClient } from "@/lib/supabase/server";

// AI question writing runs in this page's server actions.
export const maxDuration = 120;

/** Review an exam's questions before (and until anyone starts after) publishing. */
export default async function EditExamPage({ params }: { params: Promise<{ locale: string; id: string }> }) {
  const { locale, id } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("Exams");
  const r = await getTranslations("Recipes");
  const user = await getCurrentUser();
  if (!user) return null;
  const supabase = await createClient();
  const { data: exam } = await supabase.from("exams").select("*").eq("id", id).maybeSingle();
  if (!exam || !canManageExam(user, exam)) notFound();

  const [{ data: questions }, { data: menu }, { count: invited }, { count: attempts }, recipes] = await Promise.all([
    supabase.from("exam_questions").select(QUESTION_COLUMNS).eq("exam_id", id).order("position"),
    supabase.from("menus").select("name").eq("id", exam.menu_id).maybeSingle(),
    supabase.from("exam_invitees").select("user_id", { count: "exact", head: true }).eq("exam_id", id),
    supabase.from("exam_attempts").select("id", { count: "exact", head: true }).eq("exam_id", id),
    loadRecipes(supabase, { recipeIds: exam.recipe_ids }),
  ]);
  const list = (questions ?? []) as unknown as ExamQuestion[];

  const [signed, recipeUrls] = await Promise.all([
    signExamImages(supabase, list.flatMap((q) => (q.image_path ? [q.image_path] : []))),
    signPhotos(supabase, list.flatMap((q) => (q.source_photo_id ? [q.source_photo_id] : []))),
  ]);
  const drinkLabel = (recipeId: string | null) => {
    const recipe = recipeId ? recipes.get(recipeId) : null;
    if (!recipe) return null;
    return recipe.temperature ? `${recipe.productName} (${r(`temp.${recipe.temperature}`)})` : recipe.productName;
  };

  const editorQuestions: EditorQuestion[] = list.map((q) => ({
    ...q,
    points: Number(q.points),
    drink: drinkLabel(q.recipe_id),
    imageUrl: q.image_path
      ? (signed[q.image_path] ?? null)
      : q.source_photo_id
        ? (recipeUrls.get(q.source_photo_id) ?? null)
        : null,
    originalUrl: q.source_photo_id ? (recipeUrls.get(q.source_photo_id) ?? null) : null,
  }));

  const editorExam: EditorExam = {
    id: exam.id,
    title: exam.title,
    status: exam.status as EditorExam["status"],
    outlet: user.outlets.find((o) => o.id === exam.outlet_id)?.name ?? "—",
    menu: menu?.name ?? "—",
    drinks: exam.recipe_ids.flatMap((rid) => drinkLabel(rid) ?? []),
    questionCount: exam.question_count,
    questionTypes: exam.question_types,
    multiPercent: exam.multi_percent,
    timeLimit: exam.time_limit_minutes,
    passPercent: exam.pass_percent,
    openDays: exam.open_days,
    maxAttempts: exam.max_attempts,
    invited: invited ?? 0,
    started: (attempts ?? 0) > 0,
  };

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title={exam.title} note={t("editNote")} />
      <ExamEditor exam={editorExam} questions={editorQuestions} superAdmin={user.role === "ADMIN"} />
    </div>
  );
}
