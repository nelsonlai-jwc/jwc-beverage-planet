import { getTranslations, setRequestLocale } from "next-intl/server";
import { LocaleSwitch } from "@/components/shell/LocaleSwitch";
import type { SurveyInfo } from "@/components/surveys/SurveyForm";
import { DrinkSummary, ReportAnswers, type ReportAnswer } from "@/components/surveys/SurveyReport";
import { ReportHeader } from "@/components/surveys/ReportHeader";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

// Shared report of a Custom survey: anyone with the link reads it, no sign-in.
export default async function SurveyReportPage({ params }: { params: Promise<{ locale: string; token: string }> }) {
  const { locale, token } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("Surveys");
  const supabase = await createClient();
  const { data } = /^[0-9a-f]{20,64}$/.test(token)
    ? await supabase.rpc("get_survey_report", { p_token: token })
    : { data: null };
  const report = data as (Omit<SurveyInfo, "answered"> & { responses: ReportAnswer[] }) | null;

  return (
    <main className="flex min-h-dvh flex-col gap-6 bg-[#c7c9c2] px-4 py-6 text-black md:py-10">
      <div className="flex items-center justify-between gap-3">
        <span className="font-serif text-2xl">JWC</span>
        <LocaleSwitch />
      </div>
      <div className="mx-auto flex w-full max-w-3xl flex-col gap-4">
        {!report ? (
          <p className="rounded-[20px] bg-white p-6 text-base font-semibold">{t("reportNotFound")}</p>
        ) : (
          <>
            <h1 className="font-serif text-3xl md:text-4xl">{t("reportPageTitle")}</h1>
            <ReportHeader info={report} count={report.responses.length} />
            {report.drinks.map((drink) => (
              <DrinkSummary key={drink} drink={drink} rows={report.responses.filter((r) => r.drink === drink)} />
            ))}
            <ReportAnswers answers={report.responses} />
          </>
        )}
      </div>
    </main>
  );
}
