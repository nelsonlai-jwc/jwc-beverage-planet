import { useFormatter, useTranslations } from "next-intl";
import { cardClass, mutedText } from "@/components/ui/styles";
import {
  CRITERIA,
  MILK_AMOUNTS,
  isMilk,
  type SurveyDrink,
} from "@/lib/tasting/scale";

type Answer = {
  drink: string;
  scores: Record<string, number>;
  flavor_tags: string[];
  milk_amount: string | null;
};

/** One answer of a shared report: its number, never who answered. */
export type ReportAnswer = Answer & {
  no: number;
  comment: string | null;
  created_at: string;
};

const avg = (values: number[]) =>
  values.length
    ? (values.reduce((a, b) => a + b, 0) / values.length).toFixed(1)
    : "—";

/** Averages, milk amount and flavours of one drink's shown answers. */
export function DrinkSummary({ drink, rows }: { drink: SurveyDrink; rows: Answer[] }) {
  const t = useTranslations("Surveys");
  const d = useTranslations("Tasting");
  const criteria = CRITERIA[drink];
  const counts = new Map<string, number>();
  rows.forEach((r) =>
    r.flavor_tags.forEach((tag) => counts.set(tag, (counts.get(tag) ?? 0) + 1)),
  );
  const top = [...counts].sort((a, b) => b[1] - a[1]);
  return (
    <div className={`${cardClass} flex flex-col gap-2`}>
      <p className="text-sm font-semibold">
        {d(`drink.${drink}`)} · {t("answers", { count: rows.length })}
      </p>
      {rows.length > 0 && (
        <>
          <dl className="grid grid-cols-2 gap-x-4 gap-y-1.5 text-sm sm:grid-cols-4">
            {criteria.map((c) => (
              <div key={c}>
                <dt className={mutedText}>{d(`criteria.${c}`)}</dt>
                <dd className="font-semibold">
                  {avg(rows.map((r) => Number(r.scores[c])))}
                </dd>
              </div>
            ))}
            <div>
              <dt className={mutedText}>{t("average")}</dt>
              <dd className="font-semibold">
                {avg(rows.flatMap((r) => criteria.map((c) => Number(r.scores[c]))))}
              </dd>
            </div>
          </dl>
          {isMilk(drink) && (
            <p className="text-sm">
              <span className={mutedText}>{d("milkAmount")}: </span>
              {MILK_AMOUNTS.map(
                (m) =>
                  `${d(`milk.${m}`)} ${rows.filter((r) => r.milk_amount === m).length}`,
              ).join(" · ")}
            </p>
          )}
          {top.length > 0 && (
            <p className="text-sm">
              <span className={mutedText}>{t("flavours")}: </span>
              {top.map(([tag, n]) => `${d(`tags.${tag}`)} ${n}`).join(" · ")}
            </p>
          )}
        </>
      )}
    </div>
  );
}

/** Every answer of a shared report, by number, with scores and comment. */
export function ReportAnswers({ answers }: { answers: ReportAnswer[] }) {
  const t = useTranslations("Surveys");
  const d = useTranslations("Tasting");
  const format = useFormatter();
  return (
    <div className={`${cardClass} flex flex-col gap-2`}>
      <p className="text-sm font-semibold">{t("allAnswers")}</p>
      {answers.length === 0 ? (
        <p className={mutedText}>{t("noAnswers")}</p>
      ) : (
        <ul className="flex flex-col divide-y divide-black/10">
          {answers.map((r) => {
            const drink = r.drink as SurveyDrink;
            return (
              <li key={r.no} className="flex flex-col gap-0.5 py-2 text-sm">
                <span className="font-semibold">
                  #{r.no} · {d(`drink.${drink}`)} ·{" "}
                  <span className={mutedText}>
                    {format.dateTime(new Date(r.created_at), {
                      dateStyle: "medium",
                      timeStyle: "short",
                      timeZone: "Asia/Kuala_Lumpur",
                    })}
                  </span>
                </span>
                <span>
                  {(CRITERIA[drink] ?? [])
                    .map((c) => `${d(`criteria.${c}`)} ${Number(r.scores[c]).toFixed(1)}`)
                    .join(" · ")}
                </span>
                {(r.milk_amount || r.flavor_tags.length > 0) && (
                  <span className={mutedText}>
                    {[
                      r.milk_amount && d(`milk.${r.milk_amount}`),
                      ...r.flavor_tags.map((tag) => d(`tags.${tag}`)),
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                  </span>
                )}
                {r.comment && <span>“{r.comment}”</span>}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
