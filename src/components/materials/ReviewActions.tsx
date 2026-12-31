"use client";

import { toast, type ToastKey } from "@/components/ui/toast";
import { useLocale, useTranslations } from "next-intl";
import { useState, useTransition } from "react";
import { useSearchParams } from "next/navigation";
import {
  review,
  reviewChangeRequest,
  type ActionResult,
  type ReviewKind,
} from "@/app/[locale]/(app)/raw-materials/actions";
import { aiReviewMaterialRequest } from "@/app/[locale]/(app)/raw-materials/ai-review";
import { useRouter } from "@/i18n/navigation";
import { MATERIAL_RETURN_PRESETS } from "@/lib/materials/return-presets";
import { AiResult, togglePresetLine, useAiReason, type AiState } from "./AiReview";
import { divide, formatUnitCost } from "@/lib/materials/decimal";
import { UNITS, type MeasureUnit } from "@/lib/recipes/types";
import { errorClass, inputClass, primaryButtonClass, secondaryButtonClass } from "./ui";

export function useAction() {
  const t = useTranslations("RawMaterials");
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function run(action: () => Promise<ActionResult>, onDone?: () => void, done?: ToastKey) {
    setError(null);
    startTransition(async () => {
      const result = await action();
      if (!result.ok) {
        setError(t.has(`errors.${result.error}`) ? t(`errors.${result.error}`) : t("errors.UNKNOWN"));
        return;
      }
      onDone?.();
      if (done) toast(done);
      router.refresh();
    });
  }
  return { error, pending, run };
}

/** Preset reason tags above a return reason box; a tap adds or removes its line. */
export function PresetTags({
  reason,
  onChange,
  disabled,
}: {
  reason: string;
  onChange: (reason: string) => void;
  disabled?: boolean;
}) {
  const t = useTranslations("RawMaterials.returnPresets");
  const lines = reason.split("\n").map((line) => line.trim());
  return (
    <div className="flex flex-wrap gap-1.5">
      {MATERIAL_RETURN_PRESETS.map((key) => {
        const text = t(key);
        const on = lines.includes(text);
        return (
          <button
            key={key}
            type="button"
            aria-pressed={on}
            disabled={disabled}
            onClick={() => onChange(togglePresetLine(reason, text))}
            className={`rounded-full border-[1.5px] border-black px-2.5 py-1 text-left text-[13px] disabled:opacity-50 ${
              on ? "bg-black text-white" : "bg-white"
            }`}
          >
            {text}
          </button>
        );
      })}
    </div>
  );
}

/**
 * Admin: Approve, or Return with a reason (ch. 19.3). "change" is an edit or delete request.
 * AI review gives a suggestion; its reason is filled into the return box. The pending list
 * passes `ai`/`onAi` so its bulk AI review shows here too; elsewhere the card keeps its own.
 */
export function ReviewActions({
  kind,
  id,
  ai: sharedAi,
  onAi,
}: {
  kind: ReviewKind | "change";
  id: string;
  ai?: AiState;
  onAi?: () => void;
}) {
  const t = useTranslations("RawMaterials.review");
  const ta = useTranslations("RawMaterials.aiReview");
  const locale = useLocale();
  const { error, pending, run } = useAction();
  const decide = (decision: "approve" | "return", reason = "") =>
    kind === "change" ? reviewChangeRequest(id, decision, reason) : review(kind, id, decision, reason);
  const [returning, setReturning] = useState(false);
  const [reason, setReason] = useState("");
  const [touched, setTouched] = useState(false);
  const [ownAi, setOwnAi] = useState<AiState | undefined>();
  const ai = onAi ? sharedAi : ownAi;
  const aiReason = useAiReason();
  // Opened from the Pending approval list: go back to it, with its filters, after a decision.
  const router = useRouter();
  const searchParams = useSearchParams();
  const backToList = () => {
    if (searchParams.get("from") !== "approvals") return;
    const back = new URLSearchParams();
    for (const key of ["q", "type"]) {
      const value = searchParams.get(key);
      if (value) back.set(key, value);
    }
    const qs = back.toString();
    router.push(`/raw-materials/approvals${qs ? `?${qs}` : ""}`);
  };

  async function runAi() {
    if (onAi) return onAi();
    setOwnAi({ status: "running" });
    try {
      const result = await aiReviewMaterialRequest(kind, id, locale);
      setOwnAi(result.ok ? { status: "done", review: result.review } : { status: "failed" });
    } catch {
      setOwnAi({ status: "failed" });
    }
  }
  const changeReason = (value: string) => {
    setReason(value);
    setTouched(true);
  };
  // Until the Admin types, the box follows the latest AI suggestion.
  const shownReason = touched ? reason : reason || aiReason(ai);

  return (
    <div className="flex flex-col gap-3">
      <AiResult state={ai} />
      {returning ? (
        <div className="flex flex-col gap-2">
          <PresetTags reason={shownReason} onChange={changeReason} disabled={pending} />
          <label htmlFor={`reason-${id}`} className="text-sm font-semibold">
            {t("reason")}
          </label>
          <textarea
            id={`reason-${id}`}
            rows={3}
            value={shownReason}
            onChange={(event) => changeReason(event.target.value)}
            className="w-full rounded-xl border border-black/35 bg-white px-3 py-2.5 text-base focus:border-black focus:outline-none"
          />
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={pending || !shownReason.trim()}
              onClick={() =>
                run(
                  () => decide("return", shownReason),
                  () => {
                    setReturning(false);
                    backToList();
                  },
                  "returned",
                )
              }
              className={primaryButtonClass}
            >
              {t("confirmReturn")}
            </button>
            <button type="button" onClick={() => setReturning(false)} className={secondaryButtonClass}>
              {t("cancel")}
            </button>
          </div>
        </div>
      ) : (
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            disabled={pending}
            onClick={() => run(() => decide("approve"), backToList, "approved")}
            className={primaryButtonClass}
          >
            {t("approve")}
          </button>
          <button
            type="button"
            disabled={pending}
            onClick={() => setReturning(true)}
            className={secondaryButtonClass}
          >
            {t("return")}
          </button>
          <button
            type="button"
            disabled={pending || ai?.status === "running"}
            onClick={runAi}
            className={secondaryButtonClass}
          >
            {ai?.status === "done" ? ta("again") : ta("run")}
          </button>
        </div>
      )}
      {error && (
        <p role="alert" className={errorClass}>
          {error}
        </p>
      )}
    </div>
  );
}

/** Sends a draft or returned item for approval. */
export function SubmitButton({
  id,
  action,
}: {
  id: string;
  action: (id: string) => Promise<ActionResult>;
}) {
  const t = useTranslations("RawMaterials.form");
  const { error, pending, run } = useAction();
  return (
    <div className="flex flex-col gap-2">
      <button
        type="button"
        disabled={pending}
        onClick={() => run(() => action(id), undefined, "submitted")}
        className={primaryButtonClass}
      >
        {pending ? t("saving") : t("submit")}
      </button>
      {error && (
        <p role="alert" className={errorClass}>
          {error}
        </p>
      )}
    </div>
  );
}

/** Takes a pending item back to draft so its submitter can fix it. */
export function WithdrawButton({
  id,
  action,
}: {
  id: string;
  action: (id: string) => Promise<ActionResult>;
}) {
  const t = useTranslations("RawMaterials.detail");
  const { error, pending, run } = useAction();
  return (
    <div className="flex flex-col gap-2">
      <button
        type="button"
        disabled={pending}
        onClick={() => run(() => action(id), undefined, "withdrawn")}
        className={secondaryButtonClass}
      >
        {pending ? t("withdrawing") : t("withdraw")}
      </button>
      {error && (
        <p role="alert" className={errorClass}>
          {error}
        </p>
      )}
    </div>
  );
}

/**
 * New price for an approved pack or packaging item: shows old, new and the change
 * before sending it for approval. The current price stays in effect until then.
 * For a material pack ("pack") the size and unit can change with the price.
 */
export function PriceChangeForm({
  id,
  oldPrice,
  affected,
  pack,
  submit,
}: {
  id: string;
  oldPrice: number | null;
  affected: number;
  pack?: { quantity: number; unit: MeasureUnit };
  submit: (
    id: string,
    amount: string,
    freeReason: string,
    quantity?: string,
    unit?: MeasureUnit,
  ) => Promise<ActionResult>;
}) {
  const t = useTranslations("RawMaterials.priceChange");
  const { error, pending, run } = useAction();
  const [open, setOpen] = useState(false);
  const [amount, setAmount] = useState("");
  const [freeReason, setFreeReason] = useState("");
  const [quantity, setQuantity] = useState(pack ? String(pack.quantity) : "");
  const [unit, setUnit] = useState<MeasureUnit | undefined>(pack?.unit);
  const validQuantity = /^\d+(\.\d+)?$/.test(quantity) && Number(quantity) > 0;
  const sizeChanged = !!pack && (Number(quantity) !== pack.quantity || unit !== pack.unit);
  const unitChanged = !!pack && unit !== pack.unit;

  const newPrice = /^\d+(\.\d+)?$/.test(amount) ? Number(amount) : null;
  const newUnitCost = pack && newPrice !== null && validQuantity ? divide(String(newPrice), quantity) : null;
  const change =
    newPrice !== null && oldPrice !== null && oldPrice > 0
      ? ((newPrice - oldPrice) / oldPrice) * 100
      : null;

  if (!open) {
    return (
      <button type="button" onClick={() => setOpen(true)} className={secondaryButtonClass}>
        {pack ? t("openPack") : t("open")}
      </button>
    );
  }

  return (
    <div className="flex flex-col gap-3 rounded-[14px] bg-brand-base/60 p-4">
      <p className="text-[13px] font-semibold">{t("notice")}</p>
      <div className="flex flex-col gap-1.5">
        <label htmlFor={`price-${id}`} className="text-sm font-semibold">
          {t("newPrice")}
        </label>
        <div className="flex items-center gap-2">
          <span className="text-sm font-semibold">RM</span>
          <input
            id={`price-${id}`}
            inputMode="decimal"
            value={amount}
            onChange={(event) => setAmount(event.target.value.replace(",", "."))}
            className={inputClass}
          />
        </div>
      </div>
      {pack && (
        <div className="grid gap-3 sm:grid-cols-[1fr_120px]">
          <div className="flex flex-col gap-1.5">
            <label htmlFor={`size-${id}`} className="text-sm font-semibold">
              {t("packSize")}
            </label>
            <input
              id={`size-${id}`}
              inputMode="decimal"
              value={quantity}
              onChange={(event) => setQuantity(event.target.value.replace(",", "."))}
              className={inputClass}
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <label htmlFor={`unit-${id}`} className="text-sm font-semibold">
              {t("unit")}
            </label>
            <select
              id={`unit-${id}`}
              value={unit}
              onChange={(event) => setUnit(event.target.value as MeasureUnit)}
              className={inputClass}
            >
              {UNITS.map((u) => (
                <option key={u} value={u}>
                  {u}
                </option>
              ))}
            </select>
          </div>
        </div>
      )}
      {newPrice === 0 && (
        <div className="flex flex-col gap-1.5">
          <label htmlFor={`free-${id}`} className="text-sm font-semibold">
            {t("freeReason")}
          </label>
          <input
            id={`free-${id}`}
            value={freeReason}
            onChange={(event) => setFreeReason(event.target.value)}
            className={inputClass}
          />
        </div>
      )}
      <dl className="grid grid-cols-3 gap-2 text-sm">
        <div>
          <dt className="text-[#3d3f3a]">{t("old")}</dt>
          <dd className="font-semibold tabular-nums">{oldPrice !== null ? `RM${oldPrice.toFixed(2)}` : "—"}</dd>
        </div>
        <div>
          <dt className="text-[#3d3f3a]">{t("new")}</dt>
          <dd className="font-semibold tabular-nums">
            {newPrice !== null ? `RM${newPrice.toFixed(2)}` : "—"}
            {newUnitCost && newUnitCost !== "DIV_ZERO" && (
              <span className="block text-xs font-normal text-[#3d3f3a]">
                RM{formatUnitCost(newUnitCost)} / {unit}
              </span>
            )}
          </dd>
        </div>
        <div>
          <dt className="text-[#3d3f3a]">{t("change")}</dt>
          <dd className="font-semibold tabular-nums">
            {change !== null ? `${change > 0 ? "+" : ""}${change.toFixed(1)}%` : "—"}
          </dd>
        </div>
      </dl>
      {pack && sizeChanged && validQuantity && (
        <p className="text-sm font-semibold">
          {t("sizeChange", { old: `${pack.quantity} ${pack.unit}`, new: `${Number(quantity)} ${unit}` })}
        </p>
      )}
      <p className="text-[13px] text-[#3d3f3a]">{t("affected", { count: affected })}</p>
      {unitChanged && affected > 0 && (
        <p role="status" className={errorClass}>
          {t("unitWarning", { count: affected, old: pack?.unit ?? "", new: unit ?? "" })}
        </p>
      )}
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          disabled={pending || newPrice === null || (!!pack && !validQuantity)}
          onClick={() => run(() => submit(id, amount, freeReason, pack ? quantity : undefined, unit), () => setOpen(false), "submitted")}
          className={primaryButtonClass}
        >
          {t("submit")}
        </button>
        <button type="button" onClick={() => setOpen(false)} className={secondaryButtonClass}>
          {t("cancel")}
        </button>
      </div>
      {error && (
        <p role="alert" className={errorClass}>
          {error}
        </p>
      )}
    </div>
  );
}
