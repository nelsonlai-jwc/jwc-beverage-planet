"use client";

import { useTranslations } from "next-intl";
import { cardClass, mutedText } from "@/components/ui/styles";
import { AnswerSheet, type SheetQuestion } from "./AnswerSheet";
import { ScoreBadge, useExamTime } from "./ExamList";

/** public.my_exam_result */
export type MyResultData = {
  id: string;
  title: string;
  outlet: string;
  closes_at: string;
  closed: boolean;
  pass_percent: number;
  attempts: {
    attempt_no: number;
    started_at: string;
    submitted_at: string | null;
    score: number | null;
    max_score: number | null;
    passed: boolean | null;
  }[];
  sheet: SheetQuestion[] | null;
};

export function MyResult({ result, imageUrls, justSubmitted }: { result: MyResultData; imageUrls: Record<string, string>; justSubmitted: boolean }) {
  const t = useTranslations("Exams");
  const time = useExamTime();
  return (
    <div className="flex flex-col gap-4">
      {justSubmitted && <p className={`${cardClass} text-sm font-semibold`}>{t("submittedNote")}</p>}
      <section className={`${cardClass} flex flex-col gap-3`}>
        <h2 className="font-semibold">{t("myAttempts")}</h2>
        <ul className="flex flex-col gap-2">
          {result.attempts.map((a) => (
            <li key={a.attempt_no} className="flex flex-wrap items-center justify-between gap-2 border-b border-black/10 pb-2 last:border-0">
              <span className="text-sm">
                {t("attemptN", { n: a.attempt_no })} · <span className={mutedText}>{time(a.started_at)}</span>
              </span>
              {a.score != null && a.max_score != null ? (
                <ScoreBadge score={Number(a.score)} max={Number(a.max_score)} passed={!!a.passed} />
              ) : (
                <span className="text-sm">{t("person.inProgress")}</span>
              )}
            </li>
          ))}
        </ul>
        <p className={mutedText}>
          {t("passMark", { pass: result.pass_percent })} ·{" "}
          {result.closed ? t("closed") : t("answersAfterClose", { time: time(result.closes_at) })}
        </p>
      </section>
      {result.sheet && (
        <section className="flex flex-col gap-2">
          <h2 className="text-lg font-semibold">{t("answersTitle")}</h2>
          <AnswerSheet sheet={result.sheet} imageUrls={imageUrls} />
        </section>
      )}
    </div>
  );
}
