"use client";

import { useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { bulkReturnRecipeVersions } from "@/app/[locale]/(app)/recipes/actions";
import { Link, useRouter } from "@/i18n/navigation";
import { RETURN_PRESETS } from "@/lib/recipes/return-presets";
import { toast } from "@/components/ui/toast";
import type { BeverageTemp } from "@/lib/recipes/types";
import { RecipeName } from "./RecipeName";
import { alertClass, card, primaryButton, secondaryButton, smallButton, textareaClass } from "./ui";

export type PendingCard = {
  id: string;
  versionId: string;
  name: string;
  temperature: BeverageTemp | null;
  meta: string;
  href: string;
};

type Skip = { id: string; name: string; error: string; message?: string };

/**
 * Recipe versions waiting for approval. Select mode ticks several and returns them all
 * with one shared reason, each through the same Return as its review page.
 */
export function PendingList({ cards }: { cards: PendingCard[] }) {
  const t = useTranslations("Recipes");
  const [selecting, setSelecting] = useState(false);
  const [picked, setPicked] = useState<Set<string>>(new Set());

  const selected = cards.filter((c) => picked.has(c.id));
  const allPicked = cards.length > 0 && cards.every((c) => picked.has(c.id));
  const toggle = (id: string) =>
    setPicked((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  const stopSelecting = () => {
    setSelecting(false);
    setPicked(new Set());
  };

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-2">
        {!selecting ? (
          <button type="button" className={smallButton} onClick={() => setSelecting(true)} disabled={!cards.length}>
            {t("bulk.select")}
          </button>
        ) : (
          <label className="flex min-h-11 cursor-pointer items-center gap-3 text-sm font-semibold">
            <input
              type="checkbox"
              className="size-5 accent-black"
              checked={allPicked}
              onChange={() => setPicked(allPicked ? new Set() : new Set(cards.map((c) => c.id)))}
            />
            {t("bulk.selectAll", { count: cards.length })}
          </label>
        )}
      </div>

      <ul className="flex flex-col gap-3">
        {cards.map((c) => (
          <li key={c.id} className="relative">
            {/* In select mode a tap anywhere on the card ticks it instead of opening it. */}
            {selecting && (
              <label className="absolute inset-0 z-20 cursor-pointer rounded-[20px]">
                <span className="sr-only">{c.name}</span>
                <input
                  type="checkbox"
                  className="absolute left-4 top-1/2 size-5 -translate-y-1/2 accent-black sm:left-5"
                  checked={picked.has(c.id)}
                  onChange={() => toggle(c.id)}
                />
              </label>
            )}
            <Link
              href={c.href}
              className={`${card} flex-row flex-wrap items-center justify-between hover:ring-2 hover:ring-black ${selecting ? "pl-12 sm:pl-14" : ""} ${selecting && picked.has(c.id) ? "ring-2 ring-black" : ""}`}
            >
              <span className="flex flex-col gap-1">
                <span className="text-base font-semibold">
                  <RecipeName name={c.name} temperature={c.temperature} />
                </span>
                <span className="text-sm text-[#3d3f3a]">{c.meta}</span>
              </span>
              <span className="text-sm font-semibold underline">{t("review")}</span>
            </Link>
          </li>
        ))}
      </ul>

      {selecting && (
        <>
          {/* Room for the bar, so it never covers the last card. */}
          <div aria-hidden className="h-16" />
          <BulkReturnBar selected={selected} onCancel={stopSelecting} />
        </>
      )}
    </div>
  );
}

function BulkReturnBar({ selected, onCancel }: { selected: PendingCard[]; onCancel: () => void }) {
  const t = useTranslations("Recipes.bulk");
  const tr = useTranslations("Recipes");
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [report, setReport] = useState<{ done: number; skipped: Skip[] } | null>(null);
  const [pending, startTransition] = useTransition();

  const reasonLines = reason.split("\n").map((line) => line.trim());
  function togglePreset(text: string) {
    const lines = reason.split("\n");
    if (lines.some((line) => line.trim() === text)) {
      setReason(lines.filter((line) => line.trim() !== text).join("\n"));
    } else {
      setReason(reason.trim() ? `${reason.replace(/\n+$/, "")}\n${text}` : text);
    }
  }

  const reasonText = (s: Skip) => {
    if (t.has(`errors.${s.error}`)) return t(`errors.${s.error}`);
    if (tr.has(`actionErrors.${s.error}`)) return tr(`actionErrors.${s.error}`);
    return `${tr("actionErrors.UNKNOWN")} ${s.message ?? ""}`;
  };

  function sendBack() {
    if (!reason.trim()) {
      setError(tr("returnReasonRequired"));
      return;
    }
    setError(null);
    // Names are kept now: returned recipes leave the list after the refresh.
    const nameOf = new Map(selected.map((c) => [c.id, c.name]));
    startTransition(async () => {
      const results = await bulkReturnRecipeVersions(
        selected.map((c) => ({ recipeId: c.id, versionId: c.versionId })),
        reason,
      );
      const skipped = results
        .filter((r) => !r.ok)
        .map((r) => ({ id: r.id, name: nameOf.get(r.id) ?? tr("untitled"), error: r.error ?? "UNKNOWN", message: r.message }));
      const done = results.filter((r) => r.ok).length;
      setOpen(false);
      setReason("");
      setReport({ done, skipped });
      if (done > 0) toast("saved");
      router.refresh();
    });
  }

  return (
    <div
      role="region"
      aria-label={t("barLabel")}
      className="fixed inset-x-0 bottom-[calc(3rem+env(safe-area-inset-bottom))] z-20 border-t border-black/15 bg-brand-base/95 px-4 py-3 backdrop-blur md:left-60 md:px-8"
    >
      <div className="mx-auto flex max-h-[60dvh] max-w-5xl flex-col gap-3 overflow-y-auto">
        {report && (
          <div role="status" className="flex flex-col gap-2 rounded-[12px] bg-white p-3 text-sm">
            <p className="font-semibold">
              {t("resultReturned", { count: report.done })}
              {report.skipped.length > 0 && ` · ${t("resultSkipped", { count: report.skipped.length })}`}
            </p>
            {report.skipped.length > 0 && (
              <ul className="flex flex-col gap-1">
                {report.skipped.map((s) => (
                  <li key={s.id}>
                    <span className="font-semibold">{s.name}</span>: {reasonText(s)}
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}

        {open && (
          <div className="flex flex-col gap-3 rounded-[12px] bg-white p-3">
            <p className="text-sm font-semibold">{t("returnTitle", { count: selected.length })}</p>
            <p className="text-[13px] text-[#3d3f3a]">{t("returnNote")}</p>
            <div className="flex flex-wrap gap-2">
              {RETURN_PRESETS.map((key) => {
                const text = tr(`returnPresets.${key}`);
                const on = reasonLines.includes(text);
                return (
                  <button
                    key={key}
                    type="button"
                    aria-pressed={on}
                    disabled={pending}
                    onClick={() => togglePreset(text)}
                    className={`rounded-full border-[1.5px] border-black px-3 py-1.5 text-left text-sm disabled:opacity-50 ${
                      on ? "bg-black text-white" : "bg-white"
                    }`}
                  >
                    {text}
                  </button>
                );
              })}
            </div>
            <label className="flex flex-col gap-1.5">
              <span className="text-sm font-semibold">{tr("returnReason")} *</span>
              <textarea value={reason} onChange={(e) => setReason(e.target.value)} className={textareaClass} />
            </label>
            <div className="flex flex-wrap gap-2">
              <button type="button" className={primaryButton} disabled={pending || !selected.length} onClick={sendBack}>
                {t("returnConfirm", { count: selected.length })}
              </button>
              <button type="button" className={secondaryButton} disabled={pending} onClick={() => setOpen(false)}>
                {t("back")}
              </button>
            </div>
          </div>
        )}

        {error && (
          <p role="alert" className={alertClass}>
            {error}
          </p>
        )}

        <div className="flex flex-wrap items-center gap-2">
          <span className="mr-auto text-sm font-semibold" aria-live="polite">
            {pending ? t("working") : t("selected", { count: selected.length })}
          </span>
          <button
            type="button"
            className={smallButton}
            disabled={!selected.length || pending}
            onClick={() => {
              setError(null);
              setReport(null);
              setOpen(true);
            }}
          >
            {tr("return")}
          </button>
          <button type="button" className={smallButton} disabled={pending} onClick={onCancel}>
            {t("cancel")}
          </button>
        </div>
      </div>
    </div>
  );
}
