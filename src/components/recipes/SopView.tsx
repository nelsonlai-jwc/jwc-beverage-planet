import { useTranslations } from "next-intl";
import { letterFor, splitReferences } from "@/lib/recipes/letters";
import type { BeverageStyle, BeverageTemp, MeasureUnit, Photo, StepMedia, Taste } from "@/lib/recipes/types";
import { StepMediaView } from "./StepMediaView";
import { TagList } from "./ui";
import { RecipeName } from "./RecipeName";

export type SopData = {
  productName: string | null;
  style: BeverageStyle | null;
  temperature: BeverageTemp | null;
  versionNo: number;
  updatedAt?: string | null;
  yieldQuantity?: number | null;
  yieldUnit?: MeasureUnit | null;
  appearanceNotes: string | null;
  introduction?: string | null;
  tags?: string[];
  // Only the tastes that have a level (0 is a score), in the editor's order.
  tastes?: { taste: Taste; level: number }[];
  ingredients: { key: string; name: string; isPrep: boolean; quantity: number | null; unit: MeasureUnit | null }[];
  steps: { key: string; instruction: string; media?: StepMedia | null }[];
  photos: Photo[];
};

function StepNo({ no }: { no: number }) {
  return (
    <span className="inline-flex size-5 items-center justify-center rounded-full bg-black text-xs font-semibold leading-none text-white">
      {no}
    </span>
  );
}

function Letter({ letter }: { letter: string }) {
  return (
    <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-md border-[1.5px] border-black px-1 text-xs font-semibold leading-none">
      {letter}
    </span>
  );
}

// Barista layout: photo, ingredients with amounts, steps. Never shows cost (ch. 12.3, 20.3).
// Ingredients carry letters A, B, C…; steps that mention [A] show the same letter.
export function SopView({ data, draft }: { data: SopData; draft?: boolean }) {
  const t = useTranslations("Recipes");
  const cover = data.photos.find((p) => p.url);
  // Empty steps are not shown, so a step's shown number can differ from its saved one.
  const stepNumbers = new Map<number, number>();
  data.steps.forEach((s, index) => {
    if (s.instruction.trim()) stepNumbers.set(index + 1, stepNumbers.size + 1);
  });

  return (
    <article className="flex flex-col gap-5 rounded-[20px] bg-white p-5 sm:p-6">
      {draft && (
        <p className="rounded-[10px] bg-brand-orange px-3 py-2 text-sm font-semibold">{t("draftPreview")}</p>
      )}
      {cover?.url ? (
        // eslint-disable-next-line @next/next/no-img-element -- signed storage URLs
        <img src={cover.url} alt={data.productName ?? ""} className="aspect-[4/3] w-full rounded-[12px] object-cover" />
      ) : (
        <div className="flex aspect-[4/3] w-full items-center justify-center rounded-[12px] bg-[#eceee8] text-sm text-[#3d3f3a]">
          {t("noPhoto")}
        </div>
      )}
      <header className="flex flex-col gap-1">
        <h2 className="font-serif text-[24px] font-normal leading-tight md:text-[26px]">
          <RecipeName
            name={data.productName || t("untitled")}
            temperature={data.style === "PREP_MATERIAL" ? null : data.temperature}
          />
        </h2>
        <p className="text-sm text-[#3d3f3a]">
          {/* A drink's temperature already shows after its name. */}
          {[
            data.style && t(`style.${data.style}`),
            data.style === "PREP_MATERIAL" && data.temperature && t(`temp.${data.temperature}`),
            `V${data.versionNo}`,
          ]
            .filter(Boolean)
            .join(" · ")}
          {data.updatedAt && ` · ${t("updatedAt", { date: data.updatedAt })}`}
        </p>
        {data.yieldQuantity != null && (
          <p className="text-sm">{t("yieldLine", { quantity: data.yieldQuantity, unit: data.yieldUnit ?? "" })}</p>
        )}
        <TagList tags={data.tags ?? []} className="pt-1" />
      </header>

      {data.introduction && (
        <section className="flex flex-col gap-2">
          <h3 className="text-base font-semibold">{t("sections.introduction")}</h3>
          <p className="whitespace-pre-wrap text-sm">{data.introduction}</p>
        </section>
      )}

      {(data.tastes ?? []).length > 0 && (
        <section className="flex flex-col gap-2">
          <h3 className="text-base font-semibold">{t("sections.tasteLevels")}</h3>
          <ul className="flex flex-col gap-2 rounded-[12px] border-[1.5px] border-black/10 bg-[#f6f7f3] p-3">
            {(data.tastes ?? []).map(({ taste, level }) => (
              <li key={taste} className="flex items-center gap-3 text-sm">
                <span className="w-24 shrink-0">{t(`taste.${taste}`)}</span>
                <span className="flex flex-1 gap-1" aria-hidden>
                  {Array.from({ length: 10 }, (_, i) => (
                    <span key={i} className={`h-2 flex-1 rounded-full ${i < level ? "bg-black" : "bg-black/10"}`} />
                  ))}
                </span>
                <span className="w-10 shrink-0 text-right font-semibold tabular-nums">{level}/10</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="flex flex-col gap-2">
        <h3 className="text-base font-semibold">{t("sections.ingredients")}</h3>
        {data.ingredients.length === 0 ? (
          <p className="text-sm text-[#3d3f3a]">—</p>
        ) : (
          <ul className="flex flex-col divide-y divide-black/10">
            {data.ingredients.map((i, index) => (
              <li key={i.key} className="flex justify-between gap-3 py-2 text-sm">
                <span className="flex items-baseline gap-2">
                  <Letter letter={letterFor(index)} />
                  <span>{i.name}</span>
                  {i.isPrep && <span className="ml-2 text-xs font-semibold text-[#3d3f3a]">{t("prep")}</span>}
                </span>
                <span className="shrink-0 font-semibold tabular-nums">
                  {i.quantity ?? "—"} {i.unit ?? ""}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="flex flex-col gap-2">
        <h3 className="text-base font-semibold">{t("sections.method")}</h3>
        <ol className="flex flex-col gap-2">
          {data.steps
            .filter((s) => s.instruction.trim())
            .map((s, index) => (
              <li key={s.key} className="flex gap-3 text-sm">
                <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-black text-xs font-semibold text-white">
                  {index + 1}
                </span>
                <div className="flex min-w-0 flex-1 flex-col gap-2">
                  <span className="whitespace-pre-wrap pt-0.5">
                    {splitReferences(s.instruction, data.ingredients.length, stepNumbers).map((part, i) =>
                      "letter" in part ? (
                        <Letter key={i} letter={part.letter} />
                      ) : "step" in part ? (
                        <StepNo key={i} no={part.step} />
                      ) : (
                        <span key={i}>{part.text}</span>
                      ),
                    )}
                  </span>
                  {s.media && <StepMediaView media={s.media} stepNo={index + 1} />}
                </div>
              </li>
            ))}
        </ol>
      </section>

      {data.appearanceNotes && (
        <section className="flex flex-col gap-2">
          <h3 className="text-base font-semibold">{t("sections.appearance")}</h3>
          <p className="whitespace-pre-wrap text-sm">{data.appearanceNotes}</p>
        </section>
      )}
    </article>
  );
}
