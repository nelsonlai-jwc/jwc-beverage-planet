"use client";

import { useTranslations } from "next-intl";
import {
  useOutletPrefix,
  useSubjectBadge,
  useSubjectLabel,
  type SurveyInfo,
} from "@/components/surveys/SurveyForm";
import { cardClass, mutedText } from "@/components/ui/styles";

/** Name, type, outlets, date and answer count at the top of a shared report. */
export function ReportHeader({
  info,
  count,
}: {
  info: Omit<SurveyInfo, "answered">;
  count: number;
}) {
  const t = useTranslations("Surveys");
  const subject = useSubjectLabel();
  const badge = useSubjectBadge();
  const outletPrefix = useOutletPrefix();
  return (
    <div className={`${cardClass} flex flex-col gap-3`}>
      <div className="flex flex-wrap items-center gap-1.5 text-xs font-semibold">
        <span className="rounded-full bg-[#eceee8] px-2.5 py-0.5">{badge(info)}</span>
      </div>
      <p className="text-lg font-semibold">{subject(info)}</p>
      <p className={mutedText}>
        {outletPrefix(info)}
        {info.date} · {t("answers", { count })}
      </p>
      {info.note && <p className="text-sm">{info.note}</p>}
    </div>
  );
}
