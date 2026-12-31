"use client";

import { useTranslations } from "next-intl";
import type { MaterialAiReview } from "@/app/[locale]/(app)/raw-materials/ai-review";

export type AiState = { status: "running" } | { status: "failed" } | { status: "done"; review: MaterialAiReview };

const verdictClass = {
  APPROVE: "bg-brand-green/40",
  CHECK: "bg-yellow-300",
  RETURN: "bg-brand-red/30",
};

/** The AI's suggestion on a card: verdict badge plus its first issue. Suggestion only. */
export function AiResult({ state }: { state?: AiState }) {
  const t = useTranslations("RawMaterials.aiReview");
  if (!state) return null;
  if (state.status === "running") return <span className="text-sm font-semibold">{t("running")}</span>;
  if (state.status === "failed") return <span className="text-sm font-semibold text-[#c4161c]">{t("failed")}</span>;
  const { review } = state;
  const first = review.issues[0];
  return (
    <span className="flex flex-col gap-1.5 text-sm">
      <span className={`self-start rounded-full px-3 py-1 font-semibold ${verdictClass[review.verdict]}`}>
        {t(`verdict.${review.verdict}`)}
      </span>
      {review.verdict !== "APPROVE" && (first || review.summary) && (
        <span>{first ? `${first.where}: ${first.problem}` : review.summary}</span>
      )}
    </span>
  );
}

/** Return reason filled from the AI: its preset tags, then its own lines. Empty when it suggests approve. */
export function useAiReason() {
  const t = useTranslations("RawMaterials.returnPresets");
  return (state?: AiState) => {
    if (state?.status !== "done" || state.review.verdict === "APPROVE") return "";
    const { issues, returnReason } = state.review;
    const tags = [...new Set(issues.map((issue) => t(issue.preset)))];
    return [...tags, returnReason.trim()].filter(Boolean).join("\n");
  };
}

/** Tapping a preset adds its sentence as a line; tapping again removes it. */
export function togglePresetLine(reason: string, text: string) {
  const lines = reason.split("\n");
  if (lines.some((line) => line.trim() === text)) return lines.filter((line) => line.trim() !== text).join("\n");
  return reason.trim() ? `${reason.replace(/\n+$/, "")}\n${text}` : text;
}
