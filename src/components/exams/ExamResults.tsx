"use client";

import { useLocale, useTranslations } from "next-intl";
import { useState } from "react";
import { addExamPeople, closeExam, grantRetake } from "@/app/[locale]/(app)/exams/actions";
import { cardClass, errorText, mutedText, primaryButton, secondaryButton, smallButton } from "@/components/ui/styles";
import { toast } from "@/components/ui/toast";
import { Link, useRouter } from "@/i18n/navigation";
import { pick, textLang, type Text3 } from "@/lib/exams/types";
import { createClient } from "@/lib/supabase/client";
import { ScoreBadge, statusPill, useExamTime } from "./ExamList";
import { TickList, type Person } from "./NewExamForm";

/** public.exam_results */
export type Results = {
  people: {
    user_id: string;
    name: string;
    allowed: number;
    used: number;
    in_progress: boolean;
    best_attempt_id: string | null;
    score: number | null;
    max_score: number | null;
    passed: boolean | null;
    seconds: number | null;
    auto_submitted: boolean | null;
    tab_switches: number;
  }[];
  questions: { id: string; position: number; stem: Text3; answered: number; right: number }[];
};

const duration = (s: number | null) => (s == null ? "—" : `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`);

export function ExamResults({
  examId,
  outletId,
  open,
  closesAt,
  started,
  results,
}: {
  examId: string;
  outletId: string;
  open: boolean;
  closesAt: string | null;
  started: boolean;
  results: Results;
}) {
  const t = useTranslations("Exams");
  const lang = textLang(useLocale());
  const time = useExamTime();
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const people = results.people;
  const done = people.filter((p) => p.score != null);
  const passed = done.filter((p) => p.passed).length;
  const [others, setOthers] = useState<Person[] | null>(null);
  const [adding, setAdding] = useState(false);
  const [ticked, setTicked] = useState<string[]>([]);

  async function startAdding() {
    setAdding(true);
    setTicked([]);
    setOthers(null);
    const { data } = await createClient().rpc("survey_outlet_people", { p_outlet_id: outletId });
    const invited = new Set(people.map((p) => p.user_id));
    setOthers(((data ?? []) as Person[]).filter((p) => !invited.has(p.id)));
  }
  async function add() {
    if (!ticked.length) return setError(t("pickPeople"));
    setBusy(true);
    const result = await addExamPeople(examId, ticked);
    setBusy(false);
    if (!result.ok) return setError(t("saveFailed"));
    setError(null);
    setAdding(false);
    toast("saved");
    router.refresh();
  }

  async function close() {
    if (!window.confirm(t("closeConfirm"))) return;
    setBusy(true);
    const result = await closeExam(examId);
    setBusy(false);
    if (!result.ok) return setError(t("saveFailed"));
    toast("saved");
    router.refresh();
  }
  async function retake(userId: string, name: string) {
    if (!window.confirm(t("retakeConfirm", { name }))) return;
    setBusy(true);
    const result = await grantRetake(examId, userId);
    setBusy(false);
    if (!result.ok) return setError(t("saveFailed"));
    toast("saved");
    router.refresh();
  }

  const status = (p: Results["people"][number]) =>
    p.in_progress ? t("person.inProgress") : p.score != null ? null : p.used ? t("person.done") : t("person.notStarted");

  return (
    <div className="flex flex-col gap-4">
      <section className={`${cardClass} flex flex-wrap items-center justify-between gap-3`}>
        <div className="flex flex-col gap-1">
          <span className="flex items-center gap-2">
            <span className={statusPill[open ? "OPEN" : "CLOSED"]}>{t(open ? "status.OPEN" : "status.CLOSED")}</span>
            <span className="text-sm font-semibold">
              {t("resultsSummary", { done: done.length, invited: people.length, passed })}
            </span>
          </span>
          {closesAt && <span className={mutedText}>{open ? t("closesAt", { time: time(closesAt) }) : t("closed")}</span>}
        </div>
        <div className="flex flex-wrap gap-2">
          {!started && (
            <Link href={`/exams/${examId}/edit`} className={secondaryButton}>
              {t("editQuestions")}
            </Link>
          )}
          {open && (
            <button type="button" className={secondaryButton} disabled={busy} onClick={close}>
              {t("closeNow")}
            </button>
          )}
        </div>
      </section>
      {error && <p className={errorText}>{error}</p>}

      <section className="flex flex-col gap-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg font-semibold">{t("peopleTitle")}</h2>
          {open && !adding && (
            <button type="button" className={smallButton} disabled={busy} onClick={startAdding}>
              {t("addPeople")}
            </button>
          )}
        </div>
        {open && adding && (
          <div className={`${cardClass} flex flex-col gap-3`}>
            <p className={mutedText}>{t("addPeopleHint")}</p>
            {others === null ? (
              <p className={mutedText}>…</p>
            ) : others.length === 0 ? (
              <p className={mutedText}>{t("allInvited")}</p>
            ) : (
              <TickList items={others.map((p) => ({ id: p.id, label: p.full_name }))} ticked={ticked} onChange={setTicked} />
            )}
            <div className="flex flex-wrap gap-2">
              {!!others?.length && (
                <button type="button" className={primaryButton} disabled={busy || !ticked.length} onClick={add}>
                  {t("addPeopleSave")}
                </button>
              )}
              <button type="button" className={secondaryButton} disabled={busy} onClick={() => setAdding(false)}>
                {t("cancel")}
              </button>
            </div>
          </div>
        )}
        <div className="overflow-hidden rounded-[20px] bg-white">
          <ul className="divide-y divide-black/10">
            {people.map((p) => (
              <li key={p.user_id} className="flex flex-wrap items-center justify-between gap-2 px-4 py-3">
                <div className="flex min-w-0 flex-col gap-0.5">
                  <span className="font-semibold">{p.name}</span>
                  <span className={mutedText}>
                    {t("attemptsUsed", { used: p.used, allowed: p.allowed })}
                    {p.seconds != null && ` · ${t("timeUsed", { time: duration(p.seconds) })}`}
                    {p.auto_submitted && ` · ${t("autoSubmitted")}`}
                    {p.tab_switches > 0 && ` · ${t("tabSwitches", { count: p.tab_switches })}`}
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {p.score != null && p.max_score != null ? (
                    <ScoreBadge score={Number(p.score)} max={Number(p.max_score)} passed={!!p.passed} />
                  ) : (
                    <span className="text-sm">{status(p)}</span>
                  )}
                  {p.best_attempt_id && (
                    <Link href={`/exams/${examId}/attempts/${p.best_attempt_id}`} className={smallButton}>
                      {t("viewSheet")}
                    </Link>
                  )}
                  {open && p.used >= p.allowed && !p.in_progress && (
                    <button type="button" className={smallButton} disabled={busy} onClick={() => retake(p.user_id, p.name)}>
                      {t("giveRetake")}
                    </button>
                  )}
                </div>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="flex flex-col gap-2">
        <h2 className="text-lg font-semibold">{t("questionStats")}</h2>
        <p className={mutedText}>{t("questionStatsHint")}</p>
        <div className="overflow-hidden rounded-[20px] bg-white">
          <ul className="divide-y divide-black/10">
            {results.questions.map((q) => {
              const rate = q.answered ? Math.round((q.right / q.answered) * 100) : null;
              return (
                <li key={q.id} className="flex items-center gap-3 px-4 py-2.5 text-sm">
                  <span className="w-8 shrink-0 font-semibold">{q.position}</span>
                  <span className="line-clamp-2 min-w-0 flex-1">{pick(q.stem, lang)}</span>
                  <span
                    className={`shrink-0 rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                      rate == null ? "bg-[#eceee8]" : rate < 50 ? "bg-[#ff6062] text-white" : rate < 80 ? "bg-[#ff9160]" : "bg-[#2CFD53]"
                    }`}
                  >
                    {rate == null ? "—" : `${rate}%`}
                  </span>
                </li>
              );
            })}
          </ul>
        </div>
      </section>
    </div>
  );
}
