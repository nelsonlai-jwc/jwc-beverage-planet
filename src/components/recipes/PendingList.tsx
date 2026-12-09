"use client";

import { useMemo, useState, useTransition } from "react";
import { useLocale, useTranslations } from "next-intl";
import { bulkApproveRecipeVersions, bulkReturnRecipeVersions, type BulkResult } from "@/app/[locale]/(app)/recipes/actions";
import { aiReviewRecipeVersion, type AiReview } from "@/app/[locale]/(app)/recipes/ai-review";
import { Link, useRouter } from "@/i18n/navigation";
import { RETURN_PRESETS } from "@/lib/recipes/return-presets";
import { toast } from "@/components/ui/toast";
import type { BeverageTemp } from "@/lib/recipes/types";
import { LoadMore, PageSizeSelect, usePaging } from "@/components/common/Paging";
import { RecipeName } from "./RecipeName";
import { explainApprovalError } from "./ReviewActions";
import { alertClass, card, primaryButton, secondaryButton, smallButton, textareaClass } from "./ui";

export type PendingCard = {
  id: string;
  versionId: string;
  name: string;
  temperature: BeverageTemp | null;
  meta: string;
  href: string;
};

type Skip = { id: string; name: string; error: string; message?: string; details?: string };
type AiState = { status: "running" } | { status: "failed" } | { status: "done"; review: AiReview };

const verdictClass = {
  APPROVE: "bg-brand-green/40",
  CHECK: "bg-yellow-300",
  RETURN: "bg-brand-red/30",
};
// approve_recipe_version errors that explainApprovalError turns into readable lines.
const APPROVAL_ERRORS = ["RECIPE_INVALID", "COST_INCOMPLETE", "COST_UNAVAILABLE"];

/**
 * Recipe versions waiting for approval. Select mode ticks several and returns or approves
 * them all, each through the same Return / Approve as its review page, or runs the AI
 * pre-review on each (suggestion only, shown on the cards, not saved).
 */
export function PendingList({ cards }: { cards: PendingCard[] }) {
  const t = useTranslations("Recipes");
  const locale = useLocale();
  const [selecting, setSelecting] = useState(false);
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [ai, setAi] = useState<Record<string, AiState>>({});
  const [aiProgress, setAiProgress] = useState<{ done: number; total: number } | null>(null);

  // One by one, so the free AI models are not hit with many requests at once.
  async function runAi(targets: PendingCard[]) {
    setAiProgress({ done: 0, total: targets.length });
    setAi((prev) => {
      const next = { ...prev };
      for (const c of targets) next[c.id] = { status: "running" };
      return next;
    });
    for (const [index, c] of targets.entries()) {
      let state: AiState;
      try {
        const result = await aiReviewRecipeVersion(c.versionId, locale);
        state = result.ok ? { status: "done", review: result.review } : { status: "failed" };
      } catch {
        state = { status: "failed" };
      }
      setAi((prev) => ({ ...prev, [c.id]: state }));
      setAiProgress({ done: index + 1, total: targets.length });
    }
    setAiProgress(null);
  }

  // Only the first page of cards is drawn; Load more adds the next.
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
        <span className="ml-auto">
          <PageSizeSelect size={paging.size} onChange={paging.setSize} />
        </span>
      </div>

      <ul className="flex flex-col gap-3">
        {cards.slice(0, paging.limit).map((c) => (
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

function AiResult({ state }: { state?: AiState }) {
  const t = useTranslations("Recipes");
  if (!state) return null;
  if (state.status === "running") return <span className="text-sm font-semibold">{t("aiReview.running")}</span>;
  if (state.status === "failed") return <span className="text-sm font-semibold text-brand-red">{t("bulk.aiFailed")}</span>;
  const { review } = state;
  return (
    <span className="flex flex-wrap items-center gap-2 text-sm">
      <span className={`rounded-full px-3 py-1 font-semibold ${verdictClass[review.verdict]}`}>
        {t(`aiReview.verdict.${review.verdict}`)}
      </span>
      {review.verdict !== "APPROVE" && (review.issues[0]?.problem || review.summary) && (
        <span>{review.issues[0] ? `${review.issues[0].where}: ${review.issues[0].problem}` : review.summary}</span>
      )}
    </span>
  );
}

function BulkBar({
  selected,
  ai,
  onCancel,
  onAi,
  aiProgress,
}: {
  selected: PendingCard[];
  ai: Record<string, AiState>;
  onCancel: () => void;
  onAi: () => void;
  aiProgress: { done: number; total: number } | null;
}) {
  const t = useTranslations("Recipes.bulk");
  const tr = useTranslations("Recipes");
  const router = useRouter();
  // One key per bar, so a double tap cannot approve twice.
  const idempotencyKey = useMemo(() => crypto.randomUUID(), []);
  const [open, setOpen] = useState<"return" | "approve" | null>(null);
  // One reason per recipe. Ones the Admin has not typed in yet are (re)filled from the AI.
  const [reasons, setReasons] = useState<Record<string, string>>({});
  const [touched, setTouched] = useState<Set<string>>(new Set());
  const [missing, setMissing] = useState<Set<string>>(new Set());
  const [error, setError] = useState<string | null>(null);
  const [report, setReport] = useState<{ kind: "return" | "approve"; done: number; skipped: Skip[] } | null>(null);
  const [pending, startTransition] = useTransition();

  // Same fill as the review page: the matching preset tags, then the AI's own reason.
  function aiReason(id: string) {
    const state = ai[id];
    if (state?.status !== "done" || state.review.verdict === "APPROVE") return "";
    const { issues, returnReason } = state.review;
    const tags = [...new Set(issues.map((issue) => tr(`returnPresets.${issue.preset}`)))];
    return [...tags, returnReason.trim()].filter(Boolean).join("\n");
  }
  function setReason(id: string, value: string) {
    setReasons((prev) => ({ ...prev, [id]: value }));
    setTouched((prev) => new Set(prev).add(id));
    if (value.trim()) setMissing((prev) => {
      const next = new Set(prev);
      next.delete(id);
      return next;
    });
  }
  // Tapping a preset adds its sentence as a line in that recipe's reason; tapping again removes it.
  function togglePreset(id: string, text: string) {
    const reason = reasons[id] ?? "";
    const lines = reason.split("\n");
    if (lines.some((line) => line.trim() === text)) {
      setReason(id, lines.filter((line) => line.trim() !== text).join("\n"));
    } else {
      setReason(id, reason.trim() ? `${reason.replace(/\n+$/, "")}\n${text}` : text);
    }
  }

  const reasonText = (s: Skip) => {
    if (s.error === "UNKNOWN" && s.message && APPROVAL_ERRORS.includes(s.message)) {
      return explainApprovalError(tr, s.message, s.details).join(" ");
    }
    if (t.has(`errors.${s.error}`)) return t(`errors.${s.error}`);
    if (tr.has(`actionErrors.${s.error}`)) return tr(`actionErrors.${s.error}`);
    return `${tr("actionErrors.UNKNOWN")} ${s.message ?? ""}`;
  };

  function run(kind: "return" | "approve", action: () => Promise<BulkResult[]>) {
    setError(null);
    // Names are kept now: handled recipes leave the list after the refresh.
    const nameOf = new Map(selected.map((c) => [c.id, c.name]));
    startTransition(async () => {
      const results = await action();
      const skipped = results.filter((r) => !r.ok).map((r) => ({
        id: r.id,
        name: nameOf.get(r.id) ?? tr("untitled"),
        error: r.error ?? "UNKNOWN",
        message: r.message,
        details: r.details,
      }));
      const done = results.filter((r) => r.ok).length;
      setOpen(null);
      if (kind === "return") {
        setReasons({});
        setTouched(new Set());
        setMissing(new Set());
      }
      setReport({ kind, done, skipped });
      if (done > 0) toast("saved");
      router.refresh();
    });
  }

  function sendBack() {
    const empty = selected.filter((c) => !(reasons[c.id] ?? "").trim());
    if (empty.length) {
      setMissing(new Set(empty.map((c) => c.id)));
      setError(t("returnReasonsRequired", { count: empty.length }));
      return;
    }
    run("return", () =>
      bulkReturnRecipeVersions(
        selected.map((c) => ({ recipeId: c.id, versionId: c.versionId, reason: reasons[c.id] ?? "" })),
      ),
    );
  }

  function approve() {
    run("approve", () =>
      bulkApproveRecipeVersions(
        selected.map((c) => ({ recipeId: c.id, versionId: c.versionId })),
        idempotencyKey,
      ),
    );
  }

  const busy = pending || aiProgress !== null;
  const show = (panel: "return" | "approve") => {
    setError(null);
    setReport(null);
    if (panel === "return") {
      setMissing(new Set());
      setReasons((prev) => {
        const next = { ...prev };
        for (const c of selected) if (!touched.has(c.id)) next[c.id] = aiReason(c.id);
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
                    <span className="font-semibold">{s.name}</span>: {reasonText(s)}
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
              <button type="button" className={primaryButton} disabled={busy || !selected.length} onClick={approve}>
                {t("approveConfirm", { count: selected.length })}
              </button>
              <button type="button" className={secondaryButton} disabled={pending} onClick={() => setOpen(null)}>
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
                const lines = reason.split("\n").map((line) => line.trim());
                const isMissing = missing.has(c.id);
                return (
                  <li key={c.id} className="flex flex-col gap-2 border-t border-black/15 pt-3 first:border-t-0 first:pt-0">
                    <p className="text-sm">
                      <span className="font-semibold">
                        <RecipeName name={c.name} temperature={c.temperature} />
                      </span>
                      <span className="text-[#3d3f3a]"> · {c.meta}</span>
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {RETURN_PRESETS.map((key) => {
                        const text = tr(`returnPresets.${key}`);
                        const on = lines.includes(text);
                        return (
                          <button
                            key={key}
                            type="button"
                            aria-pressed={on}
                            disabled={pending}
                            onClick={() => togglePreset(c.id, text)}
                            className={`rounded-full border-[1.5px] border-black px-2.5 py-1 text-left text-[13px] disabled:opacity-50 ${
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
                      <textarea
                        value={reason}
                        aria-invalid={isMissing}
                        onChange={(e) => setReason(c.id, e.target.value)}
                        className={`${textareaClass} ${isMissing ? "border-brand-red ring-2 ring-brand-red" : ""}`}
                      />
                    </label>
                  </li>
                );
              })}
            </ul>
            <div className="flex flex-wrap gap-2">
              <button type="button" className={primaryButton} disabled={busy || !selected.length} onClick={sendBack}>
                {t("returnConfirm", { count: selected.length })}
              </button>
              <button type="button" className={secondaryButton} disabled={pending} onClick={() => setOpen(null)}>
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
            {pending
              ? t("working")
              : aiProgress
                ? t("aiProgress", aiProgress)
                : t("selected", { count: selected.length })}
          </span>
          <button type="button" className={smallButton} disabled={!selected.length || busy} onClick={onAi}>
            {t("aiReview")}
          </button>
          <button type="button" className={smallButton} disabled={!selected.length || busy} onClick={() => show("approve")}>
            {tr("approve")}
          </button>
          <button type="button" className={smallButton} disabled={!selected.length || busy} onClick={() => show("return")}>
            {tr("return")}
          </button>
          <button type="button" className={smallButton} disabled={busy} onClick={onCancel}>
            {t("cancel")}
          </button>
        </div>
      </div>
    </div>
  );
}
