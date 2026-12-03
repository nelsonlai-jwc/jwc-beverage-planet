"use client";

import { Check, X } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { cardClass } from "@/components/ui/styles";
import { optionLetter, pick, textLang, type Kind, type Text3 } from "@/lib/exams/types";

/** One attempt question by question, with what was ticked and the correct answers. */
export type SheetQuestion = {
  id: string;
  kind: Kind;
  points: number;
  stem: Text3;
  image_path: string | null;
  options: { id: string; text: Text3 }[];
  correct: string[];
  selected: string[];
  right: boolean;
};

export function AnswerSheet({ sheet, imageUrls }: { sheet: SheetQuestion[]; imageUrls: Record<string, string> }) {
  const t = useTranslations("Exams");
  const lang = textLang(useLocale());
  return (
    <div className="flex flex-col gap-3">
      {sheet.map((q, n) => (
        <article key={q.id} className={`${cardClass} flex flex-col gap-3`}>
          <header className="flex flex-wrap items-center gap-2 text-sm font-semibold">
            <span>{t("questionN", { n: n + 1 })}</span>
            <span
              className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs ${
                q.right ? "bg-[#2CFD53]" : "bg-[#ff6062] text-white"
              }`}
            >
              {q.right ? <Check size={12} aria-hidden /> : <X size={12} aria-hidden />}
              {q.right ? t("right", { count: Number(q.points) }) : q.selected.length ? t("wrong") : t("unanswered")}
            </span>
          </header>
          {q.image_path && imageUrls[q.image_path] && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={imageUrls[q.image_path]} alt="" className="max-h-64 w-auto self-start rounded-xl object-contain" />
          )}
          <p className="whitespace-pre-wrap">{pick(q.stem, lang)}</p>
          <ul className="flex flex-col gap-1.5">
            {q.options.map((o, i) => {
              const correct = q.correct.includes(o.id);
              const ticked = q.selected.includes(o.id);
              return (
                <li
                  key={o.id}
                  className={`flex items-start gap-2 rounded-xl border px-3 py-2 text-sm ${
                    correct ? "border-[#6ca452] bg-[#6ca452]/10" : ticked ? "border-[#ff6062] bg-[#ff6062]/10" : "border-black/15"
                  }`}
                >
                  <span className="font-semibold">{optionLetter(i)}.</span>
                  <span className="flex-1 whitespace-pre-wrap">{pick(o.text, lang)}</span>
                  {ticked && <span className="shrink-0 text-xs font-semibold">{t("yourChoice")}</span>}
                  {correct && <Check size={16} className="shrink-0 text-[#6ca452]" aria-label={t("form.correct")} />}
                </li>
              );
            })}
          </ul>
        </article>
      ))}
    </div>
  );
}
