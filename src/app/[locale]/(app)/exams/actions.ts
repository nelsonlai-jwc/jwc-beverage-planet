"use server";

import { z } from "zod";
import { translateTexts } from "@/lib/ai/translate";
import { getCurrentUser } from "@/lib/auth/currentUser";
import { loadDrinkFacts } from "@/lib/exams/context";
import { planQuestions, specFor, writeQuestions, type NewQuestion } from "@/lib/exams/generate";
import {
  EXAM_MEDIA_BUCKET,
  MAX_ATTEMPTS,
  MULTI_PERCENTS,
  OPEN_DAYS,
  QUESTION_COLUMNS,
  QUESTION_TYPES,
  TIME_LIMITS,
  type ExamOption,
  type ExamQuestion,
  type Kind,
  type QuestionType,
  type Text3,
  type TextLang,
} from "@/lib/exams/types";
import { MEDIA_BUCKET } from "@/lib/recipes/data";
import { createClient } from "@/lib/supabase/server";
import type { Json } from "@/types/database";

type Fail = { ok: false; error: string };

const newExamSchema = z.object({
  outletId: z.string().uuid(),
  menuId: z.string().uuid(),
  title: z.string().trim().min(1).max(100),
  recipeIds: z.array(z.string().uuid()).min(1),
  questionCount: z.number().int().min(1).max(100),
  questionTypes: z.array(z.enum(QUESTION_TYPES)).min(1),
  multiPercent: z.number().refine((v) => (MULTI_PERCENTS as readonly number[]).includes(v)),
  timeLimit: z.number().refine((v) => (TIME_LIMITS as readonly number[]).includes(v)),
  passPercent: z.number().int().min(1).max(100),
  openDays: z.number().refine((v) => (OPEN_DAYS as readonly number[]).includes(v)),
  maxAttempts: z.number().refine((v) => (MAX_ATTEMPTS as readonly number[]).includes(v)),
  people: z.array(z.string().uuid()).min(1),
});
export type NewExamInput = z.infer<typeof newExamSchema>;

/** Saves a new exam as a draft (no questions yet) with the staff who sit it. */
export async function createExam(input: NewExamInput): Promise<{ ok: true; id: string } | Fail> {
  const parsed = newExamSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "INVALID" };
  const v = parsed.data;
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("exams")
    .insert({
      outlet_id: v.outletId,
      menu_id: v.menuId,
      title: v.title,
      recipe_ids: v.recipeIds,
      question_count: v.questionCount,
      question_types: v.questionTypes,
      multi_percent: v.multiPercent,
      time_limit_minutes: v.timeLimit,
      pass_percent: v.passPercent,
      open_days: v.openDays,
      max_attempts: v.maxAttempts,
    })
    .select("id")
    .single();
  if (error || !data) return { ok: false, error: error?.code === "42501" ? "NOT_ALLOWED" : "SAVE_FAILED" };
  const { error: peopleError } = await supabase
    .from("exam_invitees")
    .insert(v.people.map((user_id) => ({ exam_id: data.id, user_id })));
  if (peopleError) {
    await supabase.rpc("delete_exam", { p_exam_id: data.id });
    return { ok: false, error: "SAVE_FAILED" };
  }
  return { ok: true, id: data.id };
}

async function loadExam(examId: string) {
  const supabase = await createClient();
  const { data: exam } = await supabase
    .from("exams")
    .select("id, menu_id, recipe_ids, question_count, question_types, multi_percent, status")
    .eq("id", examId)
    .maybeSingle();
  return { supabase, exam };
}

async function storeQuestions(
  supabase: Awaited<ReturnType<typeof createClient>>,
  examId: string,
  questions: NewQuestion[],
  firstPosition: number,
) {
  if (!questions.length) return null;
  const rows = [...questions]
    .sort((a, b) => a.n - b.n)
    .map((q, i) => ({
      exam_id: examId,
      position: firstPosition + i,
      kind: q.kind,
      qtype: q.qtype,
      stem: q.stem as unknown as Json,
      options: q.options as unknown as Json,
      correct: q.correct,
      recipe_id: q.recipe_id,
      source: q.source,
      source_photo_id: q.source_photo_id,
    }));
  const { error } = await supabase.from("exam_questions").insert(rows);
  return error;
}

const BATCH = 5;

/**
 * Writes the next few questions with the app's AI. The page calls it again until the
 * exam has its number of questions (added 0 means the AI could not write more now).
 */
export async function generateNextQuestions(
  examId: string,
): Promise<{ ok: true; added: number; total: number; target: number } | Fail> {
  const { supabase, exam } = await loadExam(examId);
  if (!exam) return { ok: false, error: "NOT_FOUND" };
  const { data: existing } = await supabase
    .from("exam_questions")
    .select("position, kind, stem")
    .eq("exam_id", examId)
    .order("position");
  const have = existing ?? [];
  const remaining = exam.question_count - have.length;
  if (remaining <= 0) return { ok: true, added: 0, total: have.length, target: exam.question_count };

  const drinks = await loadDrinkFacts(supabase, exam.menu_id, exam.recipe_ids);
  const specs = planQuestions(exam, drinks, have.length, Math.min(BATCH, remaining), have.map((q) => q.kind as Kind));
  if (!specs.length) return { ok: false, error: "NO_DATA" };
  const written = await writeQuestions(
    specs,
    have.map((q) => (q.stem as unknown as Text3).en),
  );
  if (!written) return { ok: false, error: "AI_FAILED" };
  const lastPosition = have.length ? Math.max(...have.map((q) => q.position)) : 0;
  const error = await storeQuestions(supabase, examId, written, lastPosition + 1);
  if (error) {
    console.error("Exam questions not saved", error);
    return { ok: false, error: error.code === "55000" ? "LOCKED" : "SAVE_FAILED" };
  }
  return { ok: true, added: written.length, total: have.length + written.length, target: exam.question_count };
}

/** Writes one question again: same type, kind and drink. */
export async function regenerateQuestion(questionId: string): Promise<{ ok: true } | Fail> {
  const supabase = await createClient();
  const { data: q } = await supabase
    .from("exam_questions")
    .select("id, exam_id, position, kind, qtype, recipe_id")
    .eq("id", questionId)
    .maybeSingle();
  if (!q || q.qtype === "MANUAL" || q.qtype === "PHOTO_EDIT") return { ok: false, error: "NOT_FOUND" };
  const { exam } = await loadExam(q.exam_id);
  if (!exam) return { ok: false, error: "NOT_FOUND" };
  const drinks = await loadDrinkFacts(supabase, exam.menu_id, exam.recipe_ids);
  const drink = drinks.find((d) => d.recipeId === q.recipe_id) ?? drinks[0];
  if (!drink) return { ok: false, error: "NO_DATA" };
  const { data: others } = await supabase
    .from("exam_questions")
    .select("stem")
    .eq("exam_id", q.exam_id)
    .neq("id", q.id);
  // A different n gives a different photo pick for photo questions.
  const spec = specFor(q.position + Math.floor(Math.random() * 1000), q.qtype as QuestionType, q.kind as Kind, drink, drinks);
  const written = await writeQuestions([spec], (others ?? []).map((o) => (o.stem as unknown as Text3).en));
  const next = written?.[0];
  if (!next) return { ok: false, error: "AI_FAILED" };
  const { error } = await supabase
    .from("exam_questions")
    .update({
      kind: next.kind,
      stem: next.stem as unknown as Json,
      options: next.options as unknown as Json,
      correct: next.correct,
      source: next.source,
      source_photo_id: next.source_photo_id,
      image_path: null,
    })
    .eq("id", q.id);
  return error ? { ok: false, error: error.code === "55000" ? "LOCKED" : "SAVE_FAILED" } : { ok: true };
}

const editSchema = z.object({
  examId: z.string().uuid(),
  id: z.string().uuid().nullable(),
  lang: z.enum(["en", "zh", "ms"]),
  kind: z.enum(["SINGLE", "MULTI"]),
  stem: z.string().trim().min(1).max(2000),
  options: z
    .array(z.object({ id: z.string().min(1).max(10), text: z.string().trim().min(1).max(2000), fixed: z.boolean() }))
    .min(2)
    .max(6),
  correct: z.array(z.string()).min(1),
  points: z.number().positive().max(100),
});
export type QuestionEdit = z.infer<typeof editSchema>;

/**
 * Saves a question edited (or typed) in one language. Texts that changed are
 * translated again into the other two; if translation fails they keep their old
 * text (or, for new texts, the edited text) and translated is false.
 */
export async function saveQuestion(input: QuestionEdit): Promise<{ ok: true; translated: boolean } | Fail> {
  const parsed = editSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "INVALID" };
  const v = parsed.data;
  const supabase = await createClient();
  let before: ExamQuestion | null = null;
  if (v.id) {
    const { data } = await supabase.from("exam_questions").select(QUESTION_COLUMNS).eq("id", v.id).maybeSingle();
    if (!data) return { ok: false, error: "NOT_FOUND" };
    before = data as unknown as ExamQuestion;
  }
  const lang: TextLang = v.lang;
  const oldStem = before?.stem;
  const oldOption = new Map((before?.options ?? []).map((o) => [o.id, o.text]));

  // Texts whose edited-language version changed (or are new) need translating.
  const items = [
    { key: "stem", text: v.stem, old: oldStem },
    ...v.options.map((o) => ({ key: o.id, text: o.text, old: oldOption.get(o.id) })),
  ];
  const changed = items.filter((i) => !i.old || i.old[lang] !== i.text);
  const translations = changed.length ? await translateTexts(changed.map((i) => i.text)) : [];
  const result = new Map<string, Text3>();
  items.forEach((item) => {
    const index = changed.indexOf(item);
    const fresh = index >= 0 ? translations?.[index] : null;
    const base: Text3 = item.old ?? { en: item.text, zh: item.text, ms: item.text };
    result.set(item.key, fresh ? { ...fresh, [lang]: item.text } : { ...base, [lang]: item.text });
  });

  const options: ExamOption[] = v.options.map((o) => ({
    id: o.id,
    text: result.get(o.id)!,
    ...(o.fixed ? { fixed: true } : {}),
  }));
  const row = {
    kind: v.kind,
    stem: result.get("stem") as unknown as Json,
    options: options as unknown as Json,
    correct: v.correct,
    points: v.points,
  };
  let error;
  if (v.id) {
    ({ error } = await supabase.from("exam_questions").update(row).eq("id", v.id));
  } else {
    const { data: last } = await supabase
      .from("exam_questions")
      .select("position")
      .eq("exam_id", v.examId)
      .order("position", { ascending: false })
      .limit(1);
    ({ error } = await supabase
      .from("exam_questions")
      .insert({ ...row, exam_id: v.examId, qtype: "MANUAL", position: (last?.[0]?.position ?? 0) + 1 }));
  }
  if (error) {
    console.error("Exam question not saved", error);
    return { ok: false, error: error.code === "55000" ? "LOCKED" : error.code === "23514" ? "INVALID" : "SAVE_FAILED" };
  }
  return { ok: true, translated: !changed.length || translations !== null };
}

/** Deletes a question and closes the gap in the numbering. */
export async function deleteQuestion(questionId: string): Promise<{ ok: true } | Fail> {
  const supabase = await createClient();
  const { data: q } = await supabase.from("exam_questions").select("exam_id").eq("id", questionId).maybeSingle();
  if (!q) return { ok: false, error: "NOT_FOUND" };
  const { error } = await supabase.from("exam_questions").delete().eq("id", questionId);
  if (error) return { ok: false, error: error.code === "55000" ? "LOCKED" : "SAVE_FAILED" };
  const { data: rest } = await supabase
    .from("exam_questions")
    .select("id, position")
    .eq("exam_id", q.exam_id)
    .order("position");
  for (const [i, r] of (rest ?? []).entries()) {
    if (r.position !== i + 1) await supabase.from("exam_questions").update({ position: i + 1 }).eq("id", r.id);
  }
  return { ok: true };
}

/** After the browser uploaded a photo to exam-media: the question shows it. */
export async function setQuestionPhoto(questionId: string, path: string): Promise<{ ok: true } | Fail> {
  const supabase = await createClient();
  const { data: q } = await supabase.from("exam_questions").select("exam_id").eq("id", questionId).maybeSingle();
  if (!q || !path.startsWith(`${q.exam_id}/`)) return { ok: false, error: "NOT_FOUND" };
  const { error } = await supabase
    .from("exam_questions")
    .update({ image_path: path, needs_photo_edit: false })
    .eq("id", questionId);
  return error ? { ok: false, error: error.code === "55000" ? "LOCKED" : "SAVE_FAILED" } : { ok: true };
}

/**
 * Publishes the exam: recipe photos used by questions are copied into the exam's
 * own folder first (so staff can see them and later recipe changes don't matter).
 */
export async function publishExam(examId: string): Promise<{ ok: true } | Fail> {
  const supabase = await createClient();
  const { data: questions } = await supabase
    .from("exam_questions")
    .select("id, source_photo_id, image_path, needs_photo_edit")
    .eq("exam_id", examId);
  if (!questions?.length) return { ok: false, error: "NO_QUESTIONS" };
  if (questions.some((q) => q.needs_photo_edit)) return { ok: false, error: "PHOTO_TO_EDIT" };

  const toCopy = questions.filter((q) => q.source_photo_id && !q.image_path);
  if (toCopy.length) {
    const { data: assets } = await supabase
      .from("media_assets")
      .select("id, object_path, mime_type")
      .in("id", toCopy.map((q) => q.source_photo_id!));
    for (const q of toCopy) {
      const asset = (assets ?? []).find((a) => a.id === q.source_photo_id);
      if (!asset) return { ok: false, error: "PHOTO_COPY_FAILED" };
      const { data: blob } = await supabase.storage.from(MEDIA_BUCKET).download(asset.object_path);
      if (!blob) return { ok: false, error: "PHOTO_COPY_FAILED" };
      const path = `${examId}/${q.id}-${crypto.randomUUID().slice(0, 8)}.${asset.mime_type.split("/")[1] ?? "jpg"}`;
      const { error: uploadError } = await supabase.storage
        .from(EXAM_MEDIA_BUCKET)
        .upload(path, blob, { contentType: asset.mime_type });
      if (uploadError) return { ok: false, error: "PHOTO_COPY_FAILED" };
      await supabase.from("exam_questions").update({ image_path: path }).eq("id", q.id);
    }
  }
  const { error } = await supabase.rpc("publish_exam", { p_exam_id: examId });
  if (error) {
    console.error("Exam not published", error);
    return { ok: false, error: error.code === "23514" ? "NOT_READY" : "SAVE_FAILED" };
  }
  return { ok: true };
}

/** Deletes an exam in any state with its photos, questions, invitees, attempts and answers. */
export async function deleteExam(examId: string): Promise<{ ok: true } | Fail> {
  const supabase = await createClient();
  // Photos first: storage lets them go only while the exam exists, and only for
  // someone who may delete it (others remove nothing and the RPC refuses them).
  const { data: files } = await supabase.storage.from(EXAM_MEDIA_BUCKET).list(examId, { limit: 1000 });
  if (files?.length) {
    const { error: removeError } = await supabase.storage
      .from(EXAM_MEDIA_BUCKET)
      .remove(files.map((f) => `${examId}/${f.name}`));
    if (removeError) {
      console.error("Exam photos not deleted", removeError);
      return { ok: false, error: "SAVE_FAILED" };
    }
  }
  const { error } = await supabase.rpc("delete_exam", { p_exam_id: examId });
  if (error) console.error("Exam not deleted", error);
  return error ? { ok: false, error: error.code === "42501" ? "NOT_ALLOWED" : "SAVE_FAILED" } : { ok: true };
}

/** Closes the exam now (nobody can start; answers become visible to staff). */
export async function closeExam(examId: string): Promise<{ ok: true } | Fail> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, error: "NOT_ALLOWED" };
  const supabase = await createClient();
  const { error } = await supabase.from("exams").update({ closed_at: new Date().toISOString() }).eq("id", examId);
  return error ? { ok: false, error: "SAVE_FAILED" } : { ok: true };
}

export async function grantRetake(examId: string, userId: string): Promise<{ ok: true } | Fail> {
  const supabase = await createClient();
  const { error } = await supabase.rpc("grant_exam_retake", { p_exam_id: examId, p_user_id: userId });
  return error ? { ok: false, error: "SAVE_FAILED" } : { ok: true };
}

/** Adds staff to an exam that is already out; they get the same attempts and closing time. */
export async function addExamPeople(examId: string, userIds: string[]): Promise<{ ok: true } | Fail> {
  const ids = z.array(z.string().uuid()).min(1).safeParse(userIds);
  if (!ids.success) return { ok: false, error: "SAVE_FAILED" };
  const supabase = await createClient();
  const { error } = await supabase
    .from("exam_invitees")
    .insert(ids.data.map((user_id) => ({ exam_id: examId, user_id })));
  return error ? { ok: false, error: error.code === "42501" ? "NOT_ALLOWED" : "SAVE_FAILED" } : { ok: true };
}
