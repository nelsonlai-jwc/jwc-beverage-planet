"use client";

import { Check, Copy, ImageUp, Pencil, Plus, RefreshCw, Sparkles, Trash2 } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useState } from "react";
import {
  deleteExam,
  deleteQuestion,
  generateNextQuestions,
  publishExam,
  regenerateQuestion,
  saveQuestion,
  setQuestionPhoto,
} from "@/app/[locale]/(app)/exams/actions";
import { cardClass, errorText, inputClass, labelClass, mutedText, primaryButton, secondaryButton, smallButton } from "@/components/ui/styles";
import { toast } from "@/components/ui/toast";
import { Link, useRouter } from "@/i18n/navigation";
import { EXAM_MEDIA_BUCKET, optionLetter, pick, textLang, type ExamQuestion, type Kind, type TextLang } from "@/lib/exams/types";
import { prepareImage } from "@/lib/media/prepareImage";
import { createClient } from "@/lib/supabase/client";

export type EditorQuestion = ExamQuestion & { drink: string | null; imageUrl: string | null; originalUrl: string | null };
export type EditorExam = {
  id: string;
  title: string;
  status: "DRAFT" | "PUBLISHED";
  outlet: string;
  menu: string;
  drinks: string[];
  questionCount: number;
  questionTypes: string[];
  multiPercent: number;
  timeLimit: number;
  passPercent: number;
  openDays: number;
  maxAttempts: number;
  invited: number;
  started: boolean;
};

const LANGS: TextLang[] = ["zh", "en", "ms"];

type Draft = {
  kind: Kind;
  points: string;
  stem: string;
  options: { id: string; text: string; fixed: boolean }[];
  correct: string[];
};

function toDraft(q: EditorQuestion | null, lang: TextLang): Draft {
  if (!q) {
    return {
      kind: "SINGLE",
      points: "1",
      stem: "",
      options: ["1", "2", "3", "4"].map((id) => ({ id, text: "", fixed: false })),
      correct: [],
    };
  }
  return {
    kind: q.kind,
    points: String(q.points),
    stem: pick(q.stem, lang),
    options: q.options.map((o) => ({ id: o.id, text: pick(o.text, lang), fixed: !!o.fixed })),
    correct: q.correct,
  };
}

function QuestionForm({
  examId,
  question,
  lang,
  onDone,
}: {
  examId: string;
  question: EditorQuestion | null;
  lang: TextLang;
  onDone: () => void;
}) {
  const t = useTranslations("Exams");
  const router = useRouter();
  const [draft, setDraft] = useState<Draft>(() => toDraft(question, lang));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const set = (patch: Partial<Draft>) => setDraft((d) => ({ ...d, ...patch }));

  const toggleCorrect = (id: string) => {
    if (draft.kind === "SINGLE") return set({ correct: [id] });
    set({ correct: draft.correct.includes(id) ? draft.correct.filter((x) => x !== id) : [...draft.correct, id] });
  };
  const addOption = () => {
    const next = String(Math.max(0, ...draft.options.map((o) => Number(o.id) || 0)) + 1);
    set({ options: [...draft.options, { id: next, text: "", fixed: false }] });
  };

  async function save() {
    setError(null);
    const points = Number(draft.points);
    if (!draft.stem.trim()) return setError(t("form.needStem"));
    if (draft.options.some((o) => !o.text.trim())) return setError(t("form.needOptions"));
    if (draft.kind === "SINGLE" ? draft.correct.length !== 1 : draft.correct.length < 2 || draft.correct.length >= draft.options.length) {
      return setError(draft.kind === "SINGLE" ? t("form.needOneCorrect") : t("form.needMultiCorrect"));
    }
    if (!(points > 0 && points <= 100)) return setError(t("form.needPoints"));
    setBusy(true);
    const result = await saveQuestion({
      examId,
      id: question?.id ?? null,
      lang,
      kind: draft.kind,
      stem: draft.stem,
      options: draft.options.map((o) => ({ id: o.id, text: o.text, fixed: o.fixed })),
      correct: draft.correct.filter((id) => draft.options.some((o) => o.id === id)),
      points: Math.round(points * 10) / 10,
    });
    setBusy(false);
    if (!result.ok) return setError(result.error === "LOCKED" ? t("locked") : t("saveFailed"));
    toast("saved");
    router.refresh();
    // Saved in this language; the other two kept their old text.
    if (!result.translated) return setError(t("form.notTranslated"));
    onDone();
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-4">
        {(["SINGLE", "MULTI"] as const).map((k) => (
          <label key={k} className="flex items-center gap-1.5 text-sm font-semibold">
            <input
              type="radio"
              className="size-4 accent-black"
              checked={draft.kind === k}
              onChange={() => set({ kind: k, correct: k === "SINGLE" ? draft.correct.slice(0, 1) : draft.correct })}
            />
            {t(`kind.${k}`)}
          </label>
        ))}
        <label className="flex items-center gap-2 text-sm font-semibold">
          {t("form.points")}
          <input className={`${inputClass} w-20`} type="number" min={0.5} step={0.5} max={100} value={draft.points} onChange={(e) => set({ points: e.target.value })} />
        </label>
      </div>
      <label className="flex flex-col gap-1.5">
        <span className={labelClass}>{t("form.stem", { lang: t(`lang.${lang}`) })}</span>
        <textarea className={`${inputClass} h-auto min-h-28 py-2`} value={draft.stem} onChange={(e) => set({ stem: e.target.value })} />
      </label>
      <div className="flex flex-col gap-2">
        <span className={labelClass}>{t("form.options")}</span>
        {draft.options.map((o, i) => (
          <div key={o.id} className="flex flex-wrap items-center gap-2">
            <label className="flex items-center gap-1 text-sm font-semibold" title={t("form.correct")}>
              <input
                type={draft.kind === "SINGLE" ? "radio" : "checkbox"}
                className="size-4 accent-[#6ca452]"
                checked={draft.correct.includes(o.id)}
                onChange={() => toggleCorrect(o.id)}
              />
              {optionLetter(i)}
            </label>
            <input
              className={`${inputClass} min-w-0 flex-1`}
              value={o.text}
              onChange={(e) => set({ options: draft.options.map((x) => (x.id === o.id ? { ...x, text: e.target.value } : x)) })}
            />
            <label className="flex items-center gap-1 text-xs">
              <input
                type="checkbox"
                className="size-4 accent-black"
                checked={o.fixed}
                onChange={(e) => set({ options: draft.options.map((x) => (x.id === o.id ? { ...x, fixed: e.target.checked } : x)) })}
              />
              {t("form.fixed")}
            </label>
            {draft.options.length > 2 && (
              <button
                type="button"
                className={smallButton}
                aria-label={t("form.removeOption")}
                onClick={() => set({ options: draft.options.filter((x) => x.id !== o.id), correct: draft.correct.filter((x) => x !== o.id) })}
              >
                <Trash2 size={14} aria-hidden />
              </button>
            )}
          </div>
        ))}
        {draft.options.length < 6 && (
          <button type="button" className={`${smallButton} self-start`} onClick={addOption}>
            <Plus size={14} aria-hidden /> {t("form.addOption")}
          </button>
        )}
        <span className={mutedText}>{t("form.hint")}</span>
      </div>
      {error && <p className={errorText}>{error}</p>}
      <div className="flex flex-wrap gap-2">
        <button type="button" className={primaryButton} disabled={busy} onClick={save}>
          {busy ? t("saving") : t("form.save")}
        </button>
        <button type="button" className={secondaryButton} disabled={busy} onClick={onDone}>
          {t("cancel")}
        </button>
      </div>
    </div>
  );
}

function PhotoUpload({ examId, questionId, label }: { examId: string; questionId: string; label: string }) {
  const t = useTranslations("Exams");
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function upload(file: File) {
    setError(null);
    setBusy(true);
    const prepared = await prepareImage(file);
    if (!prepared.ok) {
      setBusy(false);
      return setError(t("photoError"));
    }
    const ext = prepared.file.type.split("/")[1] ?? "jpg";
    const path = `${examId}/${questionId}-${crypto.randomUUID().slice(0, 8)}.${ext}`;
    const { error: uploadError } = await createClient()
      .storage.from(EXAM_MEDIA_BUCKET)
      .upload(path, prepared.file, { contentType: prepared.file.type });
    const result = uploadError ? null : await setQuestionPhoto(questionId, path);
    setBusy(false);
    if (!result?.ok) return setError(t("photoError"));
    toast("saved");
    router.refresh();
  }

  return (
    <span className="inline-flex flex-col gap-1">
      <label className={`${smallButton} cursor-pointer ${busy ? "opacity-50" : ""}`}>
        <ImageUp size={14} aria-hidden /> {busy ? t("saving") : label}
        <input
          type="file"
          accept="image/jpeg,image/png,image/webp,image/heic,image/heif,.heic,.heif"
          className="hidden"
          disabled={busy}
          onChange={(e) => {
            const file = e.target.files?.[0];
            e.target.value = "";
            if (file) upload(file);
          }}
        />
      </label>
      {error && <span className={errorText}>{error}</span>}
    </span>
  );
}

function QuestionCard({
  exam,
  question,
  lang,
  locked,
}: {
  exam: EditorExam;
  question: EditorQuestion;
  lang: TextLang;
  locked: boolean;
}) {
  const t = useTranslations("Exams");
  const router = useRouter();
  const [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState<"regen" | "delete" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  async function regenerate() {
    setBusy("regen");
    setError(null);
    const result = await regenerateQuestion(question.id);
    setBusy(null);
    if (!result.ok) return setError(result.error === "LOCKED" ? t("locked") : t("aiFailed"));
    router.refresh();
  }
  async function remove() {
    if (!window.confirm(t("deleteQuestionConfirm", { n: question.position }))) return;
    setBusy("delete");
    const result = await deleteQuestion(question.id);
    setBusy(null);
    if (!result.ok) return setError(result.error === "LOCKED" ? t("locked") : t("saveFailed"));
    toast("deleted");
    router.refresh();
  }

  return (
    <article
      id={`q-${question.position}`}
      className={`${cardClass} flex flex-col gap-3 ${question.needs_photo_edit ? "ring-2 ring-[#ff6062]" : ""}`}
    >
      <header className="flex flex-wrap items-start justify-between gap-2">
        <div className="flex min-w-0 flex-col gap-1">
          <span className="flex flex-wrap items-center gap-2 text-sm font-semibold">
            <span>{t("questionN", { n: question.position })}</span>
            <span className="rounded-full bg-[#eceee8] px-2.5 py-0.5 text-xs">{t(`kind.${question.kind}`)}</span>
            <span className="rounded-full bg-[#eceee8] px-2.5 py-0.5 text-xs">{t("points", { count: question.points })}</span>
            <span className="rounded-full bg-[#9a60ff]/15 px-2.5 py-0.5 text-xs">{t(`qtype.${question.qtype}`)}</span>
          </span>
          {(question.drink || question.source) && (
            <span className={mutedText}>
              {t("source")}: {[question.drink, question.source].filter(Boolean).join(" · ")}
            </span>
          )}
        </div>
        {!locked && !editing && (
          <div className="flex flex-wrap gap-1.5">
            <button type="button" className={smallButton} onClick={() => setEditing(true)} disabled={!!busy}>
              <Pencil size={14} aria-hidden /> {t("edit")}
            </button>
            {question.qtype !== "MANUAL" && question.qtype !== "PHOTO_EDIT" && (
              <button type="button" className={smallButton} onClick={regenerate} disabled={!!busy}>
                <RefreshCw size={14} aria-hidden className={busy === "regen" ? "animate-spin" : ""} /> {t("regenerate")}
              </button>
            )}
            <button type="button" className={smallButton} onClick={remove} disabled={!!busy}>
              <Trash2 size={14} aria-hidden /> {t("delete")}
            </button>
          </div>
        )}
      </header>

      {question.needs_photo_edit && (
        <div className="flex flex-col gap-2 rounded-xl bg-[#ff6062]/10 p-3 text-sm">
          <p className="font-semibold text-[#c4161c]">{t("photoEdit.title")}</p>
          <ol className="list-decimal pl-5">
            <li>
              {t("photoEdit.step1")}{" "}
              {question.originalUrl && (
                <a href={question.originalUrl} download target="_blank" rel="noreferrer" className="font-semibold underline">
                  {t("photoEdit.download")}
                </a>
              )}
            </li>
            <li>{t("photoEdit.step2")}</li>
            <li>{t("photoEdit.step3")}</li>
          </ol>
          {question.edit_prompt && (
            <div className="flex flex-col gap-1.5 rounded-lg bg-white p-2.5">
              <code className="whitespace-pre-wrap break-words text-[13px]">{question.edit_prompt}</code>
              <button
                type="button"
                className={`${smallButton} self-start`}
                onClick={async () => {
                  await navigator.clipboard.writeText(question.edit_prompt ?? "");
                  setCopied(true);
                  setTimeout(() => setCopied(false), 2000);
                }}
              >
                {copied ? <Check size={14} aria-hidden /> : <Copy size={14} aria-hidden />} {copied ? t("copied") : t("photoEdit.copyPrompt")}
              </button>
            </div>
          )}
          {!locked && <PhotoUpload examId={exam.id} questionId={question.id} label={t("photoEdit.upload")} />}
        </div>
      )}

      {question.imageUrl && !question.needs_photo_edit && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={question.imageUrl} alt="" className="max-h-72 w-auto self-start rounded-xl object-contain" />
      )}

      {editing ? (
        <QuestionForm examId={exam.id} question={question} lang={lang} onDone={() => setEditing(false)} />
      ) : (
        <>
          <p className="whitespace-pre-wrap text-base">{pick(question.stem, lang)}</p>
          <ul className="flex flex-col gap-1.5">
            {question.options.map((o, i) => {
              const right = question.correct.includes(o.id);
              return (
                <li
                  key={o.id}
                  className={`flex items-start gap-2 rounded-xl border px-3 py-2 text-sm ${
                    right ? "border-[#6ca452] bg-[#6ca452]/10" : "border-black/15"
                  }`}
                >
                  <span className="font-semibold">{optionLetter(i)}.</span>
                  <span className="flex-1 whitespace-pre-wrap">{pick(o.text, lang)}</span>
                  {right && <Check size={16} className="shrink-0 text-[#6ca452]" aria-label={t("form.correct")} />}
                </li>
              );
            })}
          </ul>
          {!locked && (question.imageUrl || question.qtype === "MANUAL") && !question.needs_photo_edit && (
            <PhotoUpload examId={exam.id} questionId={question.id} label={question.imageUrl ? t("replacePhoto") : t("addPhoto")} />
          )}
        </>
      )}
      {error && <p className={errorText}>{error}</p>}
    </article>
  );
}

/** Text the Super Admin pastes into the project chat so Claude writes the questions. */
function useClaudeRequest(exam: EditorExam) {
  const t = useTranslations("Exams");
  return [
    t("claude.heading"),
    `Exam ID: ${exam.id}`,
    `${t("claude.title")}: ${exam.title}`,
    `${t("outlet")}: ${exam.outlet} · ${t("menu")}: ${exam.menu}`,
    `${t("claude.drinks", { count: exam.drinks.length })}: ${exam.drinks.join(", ")}`,
    `${t("claude.count")}: ${exam.questionCount} · ${t("multiLabel")}: ${exam.multiPercent}%`,
    `${t("claude.types")}: ${exam.questionTypes.map((q) => t(`qtype.${q}`)).join(", ")}`,
    `${t("timeLabel")}: ${t("minutes", { count: exam.timeLimit })} · ${t("passLabel")}: ${exam.passPercent}%`,
    t("claude.footer"),
  ].join("\n");
}

export function ExamEditor({ exam, questions, superAdmin }: { exam: EditorExam; questions: EditorQuestion[]; superAdmin: boolean }) {
  const t = useTranslations("Exams");
  const router = useRouter();
  const [lang, setLang] = useState<TextLang>(textLang(useLocale()));
  const [adding, setAdding] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [progress, setProgress] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const claudeText = useClaudeRequest(exam);
  const locked = exam.started;
  const total = questions.reduce((sum, q) => sum + q.points, 0);
  const toEdit = questions.filter((q) => q.needs_photo_edit).length;
  const missing = Math.max(0, exam.questionCount - questions.length);

  async function generate() {
    setGenerating(true);
    setError(null);
    let stalls = 0;
    for (;;) {
      const result = await generateNextQuestions(exam.id);
      if (!result.ok) {
        setError(result.error === "NO_DATA" ? t("aiNoData") : result.error === "LOCKED" ? t("locked") : t("aiFailed"));
        break;
      }
      setProgress(t("aiProgress", { total: result.total, target: result.target }));
      router.refresh();
      if (result.total >= result.target) break;
      stalls = result.added ? 0 : stalls + 1;
      if (stalls >= 2) {
        setError(t("aiStalled"));
        break;
      }
    }
    setGenerating(false);
  }

  async function publish() {
    setBusy(true);
    setError(null);
    const result = await publishExam(exam.id);
    setBusy(false);
    if (!result.ok) {
      return setError(
        result.error === "PHOTO_TO_EDIT" ? t("publishPhotoToEdit") : result.error === "NO_QUESTIONS" ? t("publishNoQuestions") : t("publishFailed"),
      );
    }
    toast("published");
    router.push(`/exams/${exam.id}`);
  }

  async function removeExam() {
    if (!window.confirm(t("deleteExamConfirm"))) return;
    setBusy(true);
    const result = await deleteExam(exam.id);
    setBusy(false);
    if (!result.ok) return setError(t("saveFailed"));
    toast("deleted");
    router.push("/exams");
  }

  return (
    <div className="flex flex-col gap-4">
      <section className={`${cardClass} flex flex-col gap-2 text-sm`}>
        <div className="flex flex-wrap items-center gap-2">
          <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${exam.status === "DRAFT" ? "bg-[#eceee8]" : "bg-[#2CFD53]"}`}>
            {t(exam.status === "DRAFT" ? "status.DRAFT" : "status.OPEN")}
          </span>
          <span className="font-semibold">
            {exam.outlet} · {exam.menu}
          </span>
        </div>
        <p className={mutedText}>
          {t("drinksLabel", { count: exam.drinks.length })}: {exam.drinks.join(", ")}
        </p>
        <p className={mutedText}>
          {t("settingsLine", {
            minutes: exam.timeLimit,
            pass: exam.passPercent,
            days: exam.openDays,
            attempts: exam.maxAttempts,
            invited: exam.invited,
          })}
        </p>
        <p className="font-semibold">
          {t("questionsLine", { count: questions.length, target: exam.questionCount, points: total })}
        </p>
      </section>

      {locked ? (
        <p className={`${cardClass} text-sm font-semibold`}>
          {t("lockedNote")}{" "}
          <Link href={`/exams/${exam.id}`} className="underline">
            {t("viewResults")}
          </Link>
        </p>
      ) : (
        <section className={`${cardClass} flex flex-col gap-3`}>
          {superAdmin ? (
            <div className="flex flex-col gap-2">
              <span className={labelClass}>{t("claude.label")}</span>
              <p className={mutedText}>{t("claude.hint")}</p>
              <pre className="max-h-48 overflow-auto whitespace-pre-wrap rounded-xl bg-[#f5f5f3] p-3 text-[13px]">{claudeText}</pre>
              <button
                type="button"
                className={`${primaryButton} self-start`}
                onClick={async () => {
                  await navigator.clipboard.writeText(claudeText);
                  setCopied(true);
                  setTimeout(() => setCopied(false), 2500);
                }}
              >
                {copied ? <Check size={16} aria-hidden /> : <Copy size={16} aria-hidden />}
                {copied ? t("copied") : t("claude.copy")}
              </button>
            </div>
          ) : (
            <div className="flex flex-col gap-2">
              <button type="button" className={`${primaryButton} self-start`} disabled={generating || missing === 0} onClick={generate}>
                <Sparkles size={16} aria-hidden className={generating ? "animate-pulse" : ""} />
                {generating ? t("aiWorking") : missing ? t("aiGenerate", { count: missing }) : t("aiDone")}
              </button>
              <p className={mutedText}>{progress ?? t("aiHint")}</p>
            </div>
          )}
          <div className="flex flex-wrap gap-2 border-t border-black/10 pt-3">
            {exam.status === "DRAFT" ? (
              <button type="button" className={primaryButton} disabled={busy || generating || !questions.length || toEdit > 0} onClick={publish}>
                {t("publish")}
              </button>
            ) : (
              <Link href={`/exams/${exam.id}`} className={secondaryButton}>
                {t("viewResults")}
              </Link>
            )}
            <button type="button" className={secondaryButton} disabled={adding} onClick={() => setAdding(true)}>
              <Plus size={16} aria-hidden /> {t("addQuestion")}
            </button>
            {exam.status === "DRAFT" && (
              <button type="button" className={secondaryButton} disabled={busy} onClick={removeExam}>
                <Trash2 size={16} aria-hidden /> {t("deleteDraft")}
              </button>
            )}
          </div>
          {toEdit > 0 && <p className={errorText}>{t("photosToEdit", { count: toEdit })}</p>}
          {error && <p className={errorText}>{error}</p>}
        </section>
      )}

      <div className="flex flex-wrap items-center gap-2 text-sm">
        <span className="font-semibold">{t("viewIn")}</span>
        {LANGS.map((l) => (
          <button
            key={l}
            type="button"
            aria-pressed={lang === l}
            className={`rounded-full border px-3 py-1 font-semibold ${lang === l ? "border-black bg-black text-white" : "border-black/40 bg-white"}`}
            onClick={() => setLang(l)}
          >
            {t(`lang.${l}`)}
          </button>
        ))}
        <span className={mutedText}>{t("viewInHint")}</span>
      </div>

      {adding && (
        <section className={`${cardClass} flex flex-col gap-3`}>
          <h2 className="font-semibold">{t("addQuestion")}</h2>
          <QuestionForm examId={exam.id} question={null} lang={lang} onDone={() => setAdding(false)} />
        </section>
      )}

      {questions.length === 0 && !adding ? (
        <p className={`${cardClass} text-sm`}>{superAdmin ? t("noQuestionsClaude") : t("noQuestions")}</p>
      ) : (
        questions.map((q) => <QuestionCard key={`${q.id}-${lang}`} exam={exam} question={q} lang={lang} locked={locked} />)
      )}
    </div>
  );
}
