"use client";

import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { bulkReview, type BulkReviewItem, type BulkReviewResult, type ReviewKind } from "@/app/[locale]/(app)/raw-materials/actions";
import { aiReviewMaterialRequest } from "@/app/[locale]/(app)/raw-materials/ai-review";
import { LoadMore, PageSizeSelect, usePaging } from "@/components/common/Paging";
import { toast } from "@/components/ui/toast";
import { Link, useRouter } from "@/i18n/navigation";
import { AiResult, useAiReason, type AiState } from "./AiReview";
import { PresetTags } from "./ReviewActions";
import { cardClass, errorClass, primaryButtonClass, secondaryButtonClass } from "./ui";

export type ApprovalCard = {
  kind: ReviewKind | "change";
  id: string;
  /** Item name and request type, for the return list and the skipped list. */
  name: string;
  label: string;
  /** One line under the name: type, brand, pack / price, who and when. */
  meta: string;
  /** Detail page, where the request is approved, returned or AI-reviewed one by one. */
  href: string;
};

// Sent to the server this many at a time, so each call (and its emails) ends quickly.
const BATCH = 25;
const smallButton =
  "inline-flex h-9 items-center justify-center rounded-full border border-black bg-white px-4 text-sm font-semibold hover:bg-black/5 disabled:opacity-50";

/**
 * Raw material requests waiting for approval, listed like the recipe Pending approval tab:
 * each row opens its detail page to review it; Select mode ticks several and approves,
 * returns or AI-reviews them all.
 */
export function ApprovalList({ cards }: { cards: ApprovalCard[] }) {
  const t = useTranslations("RawMaterials.bulk");
  const locale = useLocale();
  const [selecting, setSelecting] = useState(false);
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [ai, setAi] = useState<Record<string, AiState>>({});
  const [aiProgress, setAiProgress] = useState<{ done: number; total: number } | null>(null);

  // One by one, so the free AI models are not hit with many requests at once.
  async function runAi(targets: ApprovalCard[]) {
    setAiProgress({ done: 0, total: targets.length });
    setAi((prev) => {
      const next = { ...prev };
      for (const c of targets) next[c.id] = { status: "running" };
      return next;
    });
    for (const [index, c] of targets.entries()) {
      let state: AiState;
      try {
        const result = await aiReviewMaterialRequest(c.kind, c.id, locale);
        state = result.ok ? { status: "done", review: result.review } : { status: "failed" };
      } catch {
        state = { status: "failed" };
      }
      setAi((prev) => ({ ...prev, [c.id]: state }));
      setAiProgress({ done: index + 1, total: targets.length });
    }
    setAiProgress(null);
  }

  const paging = usePaging(cards.map((c) => c.id).join());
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
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-2">
        {!selecting ? (
          <button type="button" className={smallButton} onClick={() => setSelecting(true)} disabled={!cards.length}>
            {t("select")}
          </button>
        ) : (
          <label className="flex min-h-11 cursor-pointer items-center gap-3 text-sm font-semibold">
            <input
              type="checkbox"
              className="size-5 accent-black"
              checked={allPicked}
              onChange={() => setPicked(allPicked ? new Set() : new Set(cards.map((c) => c.id)))}
            />
            {t("selectAll", { count: cards.length })}
          </label>
        )}
        <span className="ml-auto">
          <PageSizeSelect size={paging.size} onChange={paging.setSize} />
        </span>
      </div>

      <ul className="flex flex-col gap-3">
        {cards.slice(0, paging.limit).map((c) => (
          <li key={c.id} className="relative">
            {/* In select mode a tap anywhere on the card ticks it instead of opening it. */}
            {selecting && (
              <label className="absolute inset-0 z-10 cursor-pointer rounded-[20px]">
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
              className={`${cardClass} flex-row flex-wrap items-center justify-between hover:ring-2 hover:ring-black ${selecting ? "pl-12 sm:pl-14" : ""} ${selecting && picked.has(c.id) ? "ring-2 ring-black" : ""}`}
            >
              <span className="flex min-w-0 flex-col gap-1">
                <span className="text-base font-semibold">{c.name}</span>
                <span className="text-sm text-[#3d3f3a]">{c.meta}</span>
                <AiResult state={ai[c.id]} />
              </span>
              <span className="text-sm font-semibold underline">{t("review")}</span>
            </Link>
          </li>
        ))}
      </ul>
      <LoadMore shown={paging.limit} total={cards.length} onMore={paging.more} />

      {selecting && (
        <>
          {/* Room for the bar, so it never covers the last card. */}
          <div aria-hidden className="h-16" />
          <BulkBar
            selected={selected}
            ai={ai}
            onCancel={stopSelecting}
            onAi={() => runAi(selected)}
            aiProgress={aiProgress}
          />
        </>
      )}
    </div>
  );
}

type Skip = { id: string; name: string; error: string };

function BulkBar({
  selected,
  ai,
  onCancel,
  onAi,
  aiProgress,
}: {
  selected: ApprovalCard[];
  ai: Record<string, AiState>;
  onCancel: () => void;
  onAi: () => void;
  aiProgress: { done: number; total: number } | null;
}) {
  const t = useTranslations("RawMaterials.bulk");
  const tr = useTranslations("RawMaterials");
  const router = useRouter();
  const aiReason = useAiReason();
  const [open, setOpen] = useState<"return" | "approve" | null>(null);
  // One reason per request. Ones the Admin has not typed in yet are (re)filled from the AI.
  const [reasons, setReasons] = useState<Record<string, string>>({});
  const [touched, setTouched] = useState<Set<string>>(new Set());
  const [missing, setMissing] = useState<Set<string>>(new Set());
  const [error, setError] = useState<string | null>(null);
  const [report, setReport] = useState<{ kind: "return" | "approve"; done: number; skipped: Skip[] } | null>(null);
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);

  function setReason(id: string, value: string) {
    setReasons((prev) => ({ ...prev, [id]: value }));
    setTouched((prev) => new Set(prev).add(id));
    if (value.trim())
      setMissing((prev) => {
        const next = new Set(prev);
        next.delete(id);
        return next;
      });
  }

  const errorText = (code: string) =>
    tr.has(`errors.${code}`) ? tr(`errors.${code}`) : tr("errors.UNKNOWN");

  async function run(decision: "approve" | "return", items: BulkReviewItem[]) {
    setError(null);
    // Names are kept now: handled requests leave the list after the refresh.
    const nameOf = new Map(selected.map((c) => [c.id, `${c.name} (${c.label})`]));
    const results: BulkReviewResult[] = [];
    setProgress({ done: 0, total: items.length });
    for (let start = 0; start < items.length; start += BATCH) {
      const batch = items.slice(start, start + BATCH);
      try {
        results.push(...(await bulkReview(batch, decision)));
      } catch {
        results.push(...batch.map((item) => ({ kind: item.kind, id: item.id, ok: false, error: "UNKNOWN" })));
      }
      setProgress({ done: Math.min(start + BATCH, items.length), total: items.length });
    }
    setProgress(null);
    const skipped = results
      .filter((r) => !r.ok)
      .map((r) => ({ id: r.id, name: nameOf.get(r.id) ?? "", error: r.error ?? "UNKNOWN" }));
    const done = results.filter((r) => r.ok).length;
    setOpen(null);
    if (decision === "return") {
      setReasons({});
      setTouched(new Set());
      setMissing(new Set());
    }
    setReport({ kind: decision, done, skipped });
    if (done > 0) toast(decision === "approve" ? "approved" : "returned");
    router.refresh();
  }

  function sendBack() {
    const empty = selected.filter((c) => !(reasons[c.id] ?? "").trim());
    if (empty.length) {
      setMissing(new Set(empty.map((c) => c.id)));
      setError(t("returnReasonsRequired", { count: empty.length }));
      return;
    }
    void run(
      "return",
      selected.map((c) => ({ kind: c.kind, id: c.id, reason: reasons[c.id] ?? "" })),
    );
  }

  const working = progress !== null;
  const busy = working || aiProgress !== null;
  const show = (panel: "return" | "approve") => {
    setError(null);
    setReport(null);
    if (panel === "return") {
      setMissing(new Set());
      setReasons((prev) => {
        const next = { ...prev };
        for (const c of selected) if (!touched.has(c.id)) next[c.id] = aiReason(ai[c.id]);
        return next;
      });
    }
    setOpen(panel);
  };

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
              {t(report.kind === "return" ? "resultReturned" : "resultApproved", { count: report.done })}
              {report.skipped.length > 0 && ` · ${t("resultSkipped", { count: report.skipped.length })}`}
            </p>
            {report.skipped.length > 0 && (
              <ul className="flex flex-col gap-1">
                {report.skipped.map((s) => (
                  <li key={s.id}>
                    <span className="font-semibold">{s.name}</span>: {errorText(s.error)}
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}

        {open === "approve" && (
          <div className="flex flex-col gap-3 rounded-[12px] bg-white p-3">
            <p className="text-sm font-semibold">{t("approveTitle", { count: selected.length })}</p>
            <p className="text-[13px] text-[#3d3f3a]">{t("approveNote")}</p>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                className={primaryButtonClass}
                disabled={busy || !selected.length}
                onClick={() => void run("approve", selected.map((c) => ({ kind: c.kind, id: c.id })))}
              >
                {t("approveConfirm", { count: selected.length })}
              </button>
              <button type="button" className={secondaryButtonClass} disabled={working} onClick={() => setOpen(null)}>
                {t("back")}
              </button>
            </div>
          </div>
        )}

        {open === "return" && (
          <div className="flex flex-col gap-3 rounded-[12px] bg-white p-3">
            <p className="text-sm font-semibold">{t("returnTitle", { count: selected.length })}</p>
            <p className="text-[13px] text-[#3d3f3a]">{t("returnNote")}</p>
            <ul className="flex flex-col gap-3">
              {selected.map((c) => {
                const reason = reasons[c.id] ?? "";
                const isMissing = missing.has(c.id);
                return (
                  <li key={c.id} className="flex flex-col gap-2 border-t border-black/15 pt-3 first:border-t-0 first:pt-0">
                    <p className="text-sm">
                      <span className="font-semibold">{c.name}</span>
                      <span className="text-[#3d3f3a]"> · {c.label}</span>
                    </p>
                    <PresetTags reason={reason} onChange={(value) => setReason(c.id, value)} disabled={working} />
                    <label className="flex flex-col gap-1.5">
                      <span className="text-sm font-semibold">{tr("review.reason")} *</span>
                      <textarea
                        rows={2}
                        value={reason}
                        aria-invalid={isMissing}
                        onChange={(e) => setReason(c.id, e.target.value)}
                        className={`w-full rounded-xl border border-black/35 bg-white px-3 py-2.5 text-base focus:border-black focus:outline-none ${isMissing ? "border-brand-red ring-2 ring-brand-red" : ""}`}
                      />
                    </label>
                  </li>
                );
              })}
            </ul>
            <div className="flex flex-wrap gap-2">
              <button type="button" className={primaryButtonClass} disabled={busy || !selected.length} onClick={sendBack}>
                {t("returnConfirm", { count: selected.length })}
              </button>
              <button type="button" className={secondaryButtonClass} disabled={working} onClick={() => setOpen(null)}>
                {t("back")}
              </button>
            </div>
          </div>
        )}

        {error && (
          <p role="alert" className={errorClass}>
            {error}
          </p>
        )}

        <div className="flex flex-wrap items-center gap-2">
          <span className="mr-auto text-sm font-semibold" aria-live="polite">
            {progress
              ? t("working", progress)
              : aiProgress
                ? t("aiProgress", aiProgress)
                : t("selected", { count: selected.length })}
          </span>
          <button type="button" className={smallButton} disabled={!selected.length || busy} onClick={onAi}>
            {t("aiReview")}
          </button>
          <button type="button" className={smallButton} disabled={!selected.length || busy} onClick={() => show("approve")}>
            {tr("review.approve")}
          </button>
          <button type="button" className={smallButton} disabled={!selected.length || busy} onClick={() => show("return")}>
            {tr("review.return")}
          </button>
          <button type="button" className={smallButton} disabled={busy} onClick={onCancel}>
            {t("cancel")}
          </button>
        </div>
      </div>
    </div>
  );
}
