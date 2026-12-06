"use client";

import { Plus, Trash2 } from "lucide-react";
import { useFormatter, useTranslations } from "next-intl";
import { useState } from "react";
import { deleteExam } from "@/app/[locale]/(app)/exams/actions";
import { cardClass, errorText, mutedText, primaryButton, secondaryButton } from "@/components/ui/styles";
import { toast } from "@/components/ui/toast";
import { Link, useRouter } from "@/i18n/navigation";
import { createClient } from "@/lib/supabase/client";

/** One exam I am invited to (public.my_exams). */
export type MyExam = {
  id: string;
  title: string;
  outlet: string;
  closes_at: string;
  open: boolean;
  closed: boolean;
  time_limit_minutes: number;
  pass_percent: number;
  questions: number;
  total_points: number;
  allowed: number;
  used: number;
  in_progress: string | null;
  best_score: number | null;
  best_max: number | null;
  passed: boolean | null;
};

export type RunExam = {
  id: string;
  title: string;
  outlet: string;
  status: "DRAFT" | "OPEN" | "CLOSED";
  closesAt: string | null;
  createdAt: string;
  createdBy: string;
  invited: number;
  done: number;
  // People who started it at least once (their answers go when it is deleted).
  sat: number;
  canDelete: boolean;
};

export function useExamTime() {
  const format = useFormatter();
  return (iso: string) =>
    format.dateTime(new Date(iso), { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Kuala_Lumpur" });
}

const pill = "rounded-full px-2.5 py-0.5 text-xs font-semibold";
export const statusPill: Record<RunExam["status"], string> = {
  DRAFT: `${pill} bg-[#eceee8]`,
  OPEN: `${pill} bg-[#2CFD53]`,
  CLOSED: `${pill} bg-black text-white`,
};

export function ScoreBadge({ score, max, passed }: { score: number; max: number; passed: boolean }) {
  const t = useTranslations("Exams");
  return (
    <span className="inline-flex items-center gap-2">
      <span className="text-base font-semibold">{t("scoreOf", { score, max })}</span>
      <span className={`${pill} ${passed ? "bg-[#2CFD53]" : "bg-[#ff6062] text-white"}`}>
        {passed ? t("passed") : t("failed")}
      </span>
    </span>
  );
}

function MyExamCard({ exam }: { exam: MyExam }) {
  const t = useTranslations("Exams");
  const time = useExamTime();
  const router = useRouter();
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const left = exam.allowed - exam.used;
  const canStart = exam.open && !exam.in_progress && left > 0;

  async function start() {
    setBusy(true);
    setError(null);
    const { data, error: startError } = await createClient().rpc("start_exam", { p_exam_id: exam.id });
    if (startError || !data) {
      setBusy(false);
      setError(startError?.code === "55000" ? t("closedNow") : startError?.code === "54000" ? t("noAttemptsLeft") : t("startFailed"));
      return;
    }
    router.push(`/exams/take/${data}`);
  }

  return (
    <div className={`${cardClass} flex flex-col gap-3`}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-0 flex-col gap-1">
          <span className="text-base font-semibold">{exam.title}</span>
          <span className={mutedText}>
            {exam.outlet} · {t("summary", { questions: exam.questions, points: exam.total_points, minutes: exam.time_limit_minutes })}
          </span>
          <span className={mutedText}>
            {exam.closed ? t("closed") : t("closesAt", { time: time(exam.closes_at) })} ·{" "}
            {t("attemptsUsed", { used: exam.used, allowed: exam.allowed })}
          </span>
        </div>
        {exam.best_score != null && exam.best_max != null && (
          <ScoreBadge score={exam.best_score} max={exam.best_max} passed={!!exam.passed} />
        )}
      </div>
      {error && <p className={errorText}>{error}</p>}
      {confirming ? (
        <div className="flex flex-col gap-3 rounded-xl bg-[#f5f5f3] p-3">
          <p className="text-sm">{t("startConfirm", { minutes: exam.time_limit_minutes, pass: exam.pass_percent })}</p>
          <div className="flex flex-wrap gap-2">
            <button type="button" className={primaryButton} disabled={busy} onClick={start}>
              {t("startNow")}
            </button>
            <button type="button" className={secondaryButton} disabled={busy} onClick={() => setConfirming(false)}>
              {t("cancel")}
            </button>
          </div>
        </div>
      ) : (
        <div className="flex flex-wrap gap-2">
          {exam.in_progress && exam.open && (
            <Link href={`/exams/take/${exam.in_progress}`} className={primaryButton}>
              {t("continue")}
            </Link>
          )}
          {canStart && (
            <button type="button" className={primaryButton} onClick={() => setConfirming(true)}>
              {exam.used ? t("retake") : t("start")}
            </button>
          )}
          {exam.used > 0 && (
            <Link href={`/exams/${exam.id}`} className={secondaryButton}>
              {t("myResult")}
            </Link>
          )}
        </div>
      )}
    </div>
  );
}

const deleteButton =
  "inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[#c4161c] hover:bg-[#c4161c]/10 disabled:opacity-50";

export function ExamList({ mine, run, canCreate }: { mine: MyExam[]; run: RunExam[]; canCreate: boolean }) {
  const t = useTranslations("Exams");
  const time = useExamTime();
  const router = useRouter();
  const [deleting, setDeleting] = useState<RunExam | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function remove() {
    if (!deleting) return;
    setBusy(true);
    setError(null);
    const result = await deleteExam(deleting.id);
    setBusy(false);
    if (!result.ok) return setError(t(result.error === "NOT_ALLOWED" ? "deleteNotAllowed" : "saveFailed"));
    setDeleting(null);
    toast("deleted");
    router.refresh();
  }

  const askDelete = (e: RunExam) => (
    <button
      type="button"
      className={deleteButton}
      disabled={busy}
      aria-label={t("deleteExamNamed", { name: e.title })}
      title={t("delete")}
      onClick={() => {
        setError(null);
        setDeleting(e);
      }}
    >
      <Trash2 size={16} aria-hidden />
    </button>
  );
  return (
    <>
      <section className="flex flex-col gap-3">
        <h2 className="text-lg font-semibold">{t("mineTitle", { count: mine.filter((e) => e.open).length })}</h2>
        {mine.length === 0 ? (
          <p className={`${cardClass} text-sm`}>{t("noMine")}</p>
        ) : (
          mine.map((exam) => <MyExamCard key={exam.id} exam={exam} />)
        )}
      </section>

      {canCreate && (
        <section className="flex flex-col gap-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-lg font-semibold">{t("runTitle")}</h2>
            <Link href="/exams/new" className={primaryButton}>
              <Plus size={16} aria-hidden />
              {t("newExam")}
            </Link>
          </div>
          {deleting && (
            <div
              role="alertdialog"
              aria-label={t("delete")}
              className="flex flex-col gap-3 rounded-[12px] border-[1.5px] border-[#c4161c] bg-white p-4"
            >
              <p className="text-sm font-semibold">{t("deleteAnyConfirm", { name: deleting.title, count: deleting.sat })}</p>
              {error && <p className={errorText}>{error}</p>}
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={busy}
                  className="inline-flex h-9 items-center justify-center rounded-full bg-[#c4161c] px-5 text-sm font-semibold text-white hover:bg-[#c4161c]/85 disabled:opacity-50"
                  onClick={remove}
                >
                  {t("deleteYes")}
                </button>
                <button type="button" disabled={busy} className={secondaryButton} onClick={() => setDeleting(null)}>
                  {t("cancel")}
                </button>
              </div>
            </div>
          )}
          {run.length === 0 ? (
            <p className={`${cardClass} text-sm`}>{t("noRun")}</p>
          ) : (
            <div className="overflow-hidden rounded-[20px] bg-white">
              {/* Phone: rows; desktop: table. */}
              <ul className="divide-y divide-black/10 md:hidden">
                {run.map((e) => (
                  <li key={e.id} className="flex items-center gap-2 pr-3">
                    <Link
                      href={e.status === "DRAFT" ? `/exams/${e.id}/edit` : `/exams/${e.id}`}
                      className="flex min-w-0 flex-1 flex-col gap-1 p-4"
                    >
                      <span className="flex items-center gap-2">
                        <span className={statusPill[e.status]}>{t(`status.${e.status}`)}</span>
                        <span className="font-semibold">{e.title}</span>
                      </span>
                      <span className={mutedText}>
                        {e.outlet} · {t("doneOf", { done: e.done, invited: e.invited })}
                      </span>
                    </Link>
                    {e.canDelete && askDelete(e)}
                  </li>
                ))}
              </ul>
              <table className="hidden w-full text-sm md:table">
                <thead className="bg-[#f5f5f3] text-left text-[13px] text-[#3d3f3a]">
                  <tr>
                    <th className="px-4 py-2 font-medium">{t("col.title")}</th>
                    <th className="px-4 py-2 font-medium">{t("col.outlet")}</th>
                    <th className="px-4 py-2 font-medium">{t("col.status")}</th>
                    <th className="px-4 py-2 font-medium">{t("col.done")}</th>
                    <th className="px-4 py-2 font-medium">{t("col.closes")}</th>
                    <th className="px-4 py-2 font-medium">{t("col.createdBy")}</th>
                    <th className="w-12 px-2 py-2">
                      <span className="sr-only">{t("delete")}</span>
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-black/10">
                  {run.map((e) => (
                    <tr key={e.id} className="hover:bg-black/[0.03]">
                      <td className="px-4 py-2.5 font-semibold">
                        <Link href={e.status === "DRAFT" ? `/exams/${e.id}/edit` : `/exams/${e.id}`} className="hover:underline">
                          {e.title}
                        </Link>
                      </td>
                      <td className="px-4 py-2.5">{e.outlet}</td>
                      <td className="px-4 py-2.5">
                        <span className={statusPill[e.status]}>{t(`status.${e.status}`)}</span>
                      </td>
                      <td className="px-4 py-2.5">{t("doneOf", { done: e.done, invited: e.invited })}</td>
                      <td className="px-4 py-2.5">{e.closesAt ? time(e.closesAt) : "—"}</td>
                      <td className="px-4 py-2.5">{e.createdBy}</td>
                      <td className="px-2 py-1.5 text-right">{e.canDelete && askDelete(e)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}
    </>
  );
}
