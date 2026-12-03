"use client";

import { ChevronLeft, ChevronRight, Clock } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useCallback, useEffect, useRef, useState } from "react";
import { cardClass, errorText, mutedText, primaryButton, secondaryButton } from "@/components/ui/styles";
import { useRouter } from "@/i18n/navigation";
import { optionLetter, pick, textLang, type Kind, type Text3 } from "@/lib/exams/types";
import { createClient } from "@/lib/supabase/client";

/** public.get_exam_attempt: my questions in my order, without the answers. */
export type TakeAttempt = {
  id: string;
  exam_id: string;
  title: string;
  outlet: string;
  attempt_no: number;
  started_at: string;
  deadline_at: string;
  submitted_at: string | null;
  now: string;
  pass_percent: number;
  questions: {
    id: string;
    kind: Kind;
    points: number;
    stem: Text3;
    image_path: string | null;
    options: { id: string; text: Text3 }[];
    selected: string[];
  }[];
};

const clock = (ms: number) => {
  const s = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
};

export function ExamTaker({ attempt, imageUrls }: { attempt: TakeAttempt; imageUrls: Record<string, string> }) {
  const t = useTranslations("Exams");
  const lang = textLang(useLocale());
  const router = useRouter();
  const questions = attempt.questions;
  const [index, setIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<string, string[]>>(() =>
    Object.fromEntries(questions.map((q) => [q.id, q.selected])),
  );
  const [unsaved, setUnsaved] = useState<Set<string>>(new Set());
  const [confirming, setConfirming] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Server clock minus this device's clock, so a wrong phone clock does not matter.
  const offset = useRef(new Date(attempt.now).getTime() - Date.now());
  const deadline = new Date(attempt.deadline_at).getTime();
  const [left, setLeft] = useState(() => deadline - (Date.now() + offset.current));
  const done = useRef(false);
  const supabase = useRef(createClient());

  const submit = useCallback(async () => {
    if (done.current) return;
    done.current = true;
    setSubmitting(true);
    const { error: submitError } = await supabase.current.rpc("submit_exam_attempt", { p_attempt_id: attempt.id });
    if (submitError) {
      done.current = false;
      setSubmitting(false);
      setError(t("submitFailed"));
      return;
    }
    router.replace(`/exams/${attempt.exam_id}?submitted=1`);
  }, [attempt.exam_id, attempt.id, router, t]);

  // Timer; hands in by itself when time is up.
  useEffect(() => {
    const timer = setInterval(() => {
      const ms = deadline - (Date.now() + offset.current);
      setLeft(ms);
      if (ms <= 0) {
        clearInterval(timer);
        submit();
      }
    }, 500);
    return () => clearInterval(timer);
  }, [deadline, submit]);

  // Leaving the page (another app or tab) is counted for the creator.
  useEffect(() => {
    const onHide = () => {
      if (document.visibilityState === "hidden" && !done.current) {
        supabase.current.rpc("note_exam_tab_switch", { p_attempt_id: attempt.id }).then(() => undefined);
      }
    };
    document.addEventListener("visibilitychange", onHide);
    return () => document.removeEventListener("visibilitychange", onHide);
  }, [attempt.id]);

  async function save(questionId: string, selected: string[]) {
    setUnsaved((s) => new Set(s).add(questionId));
    const { error: saveError } = await supabase.current.rpc("save_exam_answer", {
      p_attempt_id: attempt.id,
      p_question_id: questionId,
      p_selected: selected,
    });
    if (saveError) {
      if (saveError.code === "55000") return submit();
      setError(t("saveAnswerFailed"));
      return;
    }
    setError(null);
    setUnsaved((s) => {
      const next = new Set(s);
      next.delete(questionId);
      return next;
    });
  }

  function choose(questionId: string, kind: Kind, optionId: string) {
    const current = answers[questionId] ?? [];
    const next =
      kind === "SINGLE"
        ? current.includes(optionId)
          ? []
          : [optionId]
        : current.includes(optionId)
          ? current.filter((x) => x !== optionId)
          : [...current, optionId];
    setAnswers((a) => ({ ...a, [questionId]: next }));
    save(questionId, next);
  }

  const q = questions[index];
  const answered = questions.filter((x) => (answers[x.id] ?? []).length).length;
  const unanswered = questions.length - answered;
  const selected = answers[q.id] ?? [];

  return (
    <div className="flex flex-col gap-4 pb-6">
      <div className="sticky top-0 z-10 -mx-4 flex items-center justify-between gap-3 bg-[#c7c9c2] px-4 py-2 sm:mx-0 sm:rounded-2xl sm:px-4">
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold">{attempt.title}</p>
          <p className="text-xs text-[#3d3f3a]">{t("answeredOf", { answered, total: questions.length })}</p>
        </div>
        <span
          className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 font-mono text-lg font-semibold ${
            left < 60_000 ? "bg-[#ff6062] text-white" : "bg-white"
          }`}
          aria-label={t("timeLeft")}
          role="timer"
        >
          <Clock size={16} aria-hidden />
          {clock(left)}
        </span>
      </div>

      <article className={`${cardClass} flex flex-col gap-4`}>
        <header className="flex flex-wrap items-center gap-2 text-sm font-semibold">
          <span>{t("questionN", { n: index + 1 })}</span>
          <span className="rounded-full bg-[#eceee8] px-2.5 py-0.5 text-xs">
            {q.kind === "MULTI" ? t("chooseAll") : t("chooseOne")}
          </span>
          <span className="rounded-full bg-[#eceee8] px-2.5 py-0.5 text-xs">{t("points", { count: Number(q.points) })}</span>
        </header>
        {q.image_path && imageUrls[q.image_path] && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={imageUrls[q.image_path]} alt="" className="max-h-80 w-auto self-center rounded-xl object-contain" />
        )}
        <p className="whitespace-pre-wrap text-base leading-relaxed">{pick(q.stem, lang)}</p>
        <ul className="flex flex-col gap-2" role={q.kind === "MULTI" ? "group" : "radiogroup"}>
          {q.options.map((o, i) => {
            const on = selected.includes(o.id);
            return (
              <li key={o.id}>
                <button
                  type="button"
                  role={q.kind === "MULTI" ? "checkbox" : "radio"}
                  aria-checked={on}
                  disabled={submitting}
                  onClick={() => choose(q.id, q.kind, o.id)}
                  className={`flex min-h-12 w-full items-start gap-3 rounded-xl border px-3 py-2.5 text-left text-[15px] ${
                    on ? "border-black bg-black text-white" : "border-black/25 bg-white hover:bg-black/5"
                  }`}
                >
                  <span
                    className={`mt-0.5 inline-flex size-5 shrink-0 items-center justify-center border text-xs font-semibold ${
                      q.kind === "MULTI" ? "rounded" : "rounded-full"
                    } ${on ? "border-white" : "border-black/50"}`}
                  >
                    {optionLetter(i)}
                  </span>
                  <span className="whitespace-pre-wrap">{pick(o.text, lang)}</span>
                </button>
              </li>
            );
          })}
        </ul>
        {unsaved.has(q.id) && <p className={mutedText}>{t("savingAnswer")}</p>}
      </article>

      <div className="flex items-center justify-between gap-2">
        <button type="button" className={secondaryButton} disabled={index === 0} onClick={() => setIndex(index - 1)}>
          <ChevronLeft size={16} aria-hidden /> {t("prev")}
        </button>
        {index < questions.length - 1 ? (
          <button type="button" className={primaryButton} onClick={() => setIndex(index + 1)}>
            {t("next")} <ChevronRight size={16} aria-hidden />
          </button>
        ) : (
          <button type="button" className={primaryButton} disabled={submitting} onClick={() => setConfirming(true)}>
            {t("handIn")}
          </button>
        )}
      </div>

      <nav aria-label={t("questionList")} className={`${cardClass} flex flex-col gap-3`}>
        <div className="grid grid-cols-6 gap-2 sm:grid-cols-10">
          {questions.map((x, i) => {
            const isAnswered = (answers[x.id] ?? []).length > 0;
            return (
              <button
                key={x.id}
                type="button"
                aria-current={i === index}
                onClick={() => setIndex(i)}
                className={`h-10 rounded-lg border text-sm font-semibold ${
                  isAnswered ? "border-black bg-black text-white" : "border-black/30 bg-white"
                } ${i === index ? "ring-2 ring-[#9a60ff] ring-offset-1" : ""}`}
              >
                {i + 1}
              </button>
            );
          })}
        </div>
        <button type="button" className={`${secondaryButton} self-start`} disabled={submitting} onClick={() => setConfirming(true)}>
          {t("handIn")}
        </button>
      </nav>

      {confirming && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 p-4 sm:items-center" role="dialog" aria-modal>
          <div className={`${cardClass} flex w-full max-w-md flex-col gap-3`}>
            <p className="font-semibold">{t("handInTitle")}</p>
            <p className="text-sm">{unanswered ? t("handInUnanswered", { count: unanswered }) : t("handInAll")}</p>
            {unsaved.size > 0 && <p className={errorText}>{t("handInUnsaved")}</p>}
            <div className="flex flex-wrap gap-2">
              <button type="button" className={primaryButton} disabled={submitting} onClick={submit}>
                {submitting ? t("saving") : t("handInNow")}
              </button>
              <button type="button" className={secondaryButton} disabled={submitting} onClick={() => setConfirming(false)}>
                {t("keepGoing")}
              </button>
            </div>
          </div>
        </div>
      )}
      {error && <p className={errorText}>{error}</p>}
      {submitting && !confirming && <p className={mutedText}>{t("handingIn")}</p>}
    </div>
  );
}
