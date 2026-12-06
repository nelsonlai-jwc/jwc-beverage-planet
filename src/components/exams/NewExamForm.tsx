"use client";

import { useTranslations } from "next-intl";
import { useEffect, useMemo, useState } from "react";
import { createExam } from "@/app/[locale]/(app)/exams/actions";
import { cardClass, errorText, inputClass, labelClass, mutedText, primaryButton, secondaryButton } from "@/components/ui/styles";
import { Link, useRouter } from "@/i18n/navigation";
import type { Outlet } from "@/lib/auth/currentUser";
import {
  CLAUDE_ONLY_TYPES,
  MAX_ATTEMPTS,
  MULTI_PERCENTS,
  OPEN_DAYS,
  OPTIONAL_DATA_TYPES,
  QUESTION_TYPES,
  TIME_LIMITS,
  type QuestionType,
} from "@/lib/exams/types";
import { createClient } from "@/lib/supabase/client";

export type MenuOption = { id: string; name: string; outletId: string; drinks: { id: string; label: string }[] };
export type Person = { id: string; full_name: string; role: string };

const chip = (on: boolean) =>
  `inline-flex min-h-9 items-center rounded-full border px-3.5 text-sm font-semibold ${
    on ? "border-black bg-black text-white" : "border-black/40 bg-white"
  }`;

function Chips<T extends number>({ values, value, onChange, label }: { values: readonly T[]; value: T; onChange: (v: T) => void; label: (v: T) => string }) {
  return (
    <div className="flex flex-wrap gap-2">
      {values.map((v) => (
        <button key={v} type="button" className={chip(v === value)} aria-pressed={v === value} onClick={() => onChange(v)}>
          {label(v)}
        </button>
      ))}
    </div>
  );
}

export function TickList({
  items,
  ticked,
  onChange,
}: {
  items: { id: string; label: string; hint?: string }[];
  ticked: string[];
  onChange: (ids: string[]) => void;
}) {
  const t = useTranslations("Exams");
  return (
    <div className="flex flex-col gap-2">
      <div className="flex gap-2">
        <button type="button" className="text-sm font-semibold underline" onClick={() => onChange(items.map((i) => i.id))}>
          {t("tickAll")}
        </button>
        <button type="button" className="text-sm font-semibold underline" onClick={() => onChange([])}>
          {t("tickNone")}
        </button>
      </div>
      <div className="grid gap-1.5 sm:grid-cols-2">
        {items.map((item) => (
          <label key={item.id} className="flex items-start gap-2 rounded-xl border border-black/15 px-3 py-2 text-sm">
            <input
              type="checkbox"
              className="mt-0.5 size-4 accent-black"
              checked={ticked.includes(item.id)}
              onChange={(e) => onChange(e.target.checked ? [...ticked, item.id] : ticked.filter((x) => x !== item.id))}
            />
            <span className="flex flex-col">
              <span>{item.label}</span>
              {item.hint && <span className="text-xs text-[#6b6d67]">{item.hint}</span>}
            </span>
          </label>
        ))}
      </div>
    </div>
  );
}

export function NewExamForm({ outlets, menus, superAdmin }: { outlets: Outlet[]; menus: MenuOption[]; superAdmin: boolean }) {
  const t = useTranslations("Exams");
  const router = useRouter();
  const outletsWithMenus = outlets.filter((o) => menus.some((m) => m.outletId === o.id));
  const [outletId, setOutletId] = useState(outletsWithMenus[0]?.id ?? "");
  const outletMenus = menus.filter((m) => m.outletId === outletId);
  const [menuId, setMenuId] = useState(outletMenus[0]?.id ?? "");
  const menu = menus.find((m) => m.id === menuId);
  const [drinks, setDrinks] = useState<string[]>(menu?.drinks.map((d) => d.id) ?? []);
  const [title, setTitle] = useState("");
  const [count, setCount] = useState("20");
  // PHOTO_EDIT needs Claude (Super Admin's exams); the app's AI cannot edit photos.
  const typeChoices = QUESTION_TYPES.filter((q) => superAdmin || !CLAUDE_ONLY_TYPES.includes(q));
  const [types, setTypes] = useState<string[]>([...typeChoices]);
  const [multi, setMulti] = useState<(typeof MULTI_PERCENTS)[number]>(40);
  const [timeLimit, setTimeLimit] = useState<(typeof TIME_LIMITS)[number]>(20);
  const [pass, setPass] = useState("80");
  const [openDays, setOpenDays] = useState<(typeof OPEN_DAYS)[number]>(3);
  const [attempts, setAttempts] = useState<(typeof MAX_ATTEMPTS)[number]>(1);
  const [people, setPeople] = useState<Person[] | null>(null);
  const [ticked, setTicked] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!outletId) return;
    let live = true;
    setPeople(null);
    createClient()
      .rpc("survey_outlet_people", { p_outlet_id: outletId })
      .then(({ data }) => {
        if (!live) return;
        const list = (data ?? []) as Person[];
        setPeople(list);
        setTicked(list.map((p) => p.id));
      });
    return () => {
      live = false;
    };
  }, [outletId]);

  const pickOutlet = (id: string) => {
    setOutletId(id);
    const first = menus.find((m) => m.outletId === id);
    setMenuId(first?.id ?? "");
    setDrinks(first?.drinks.map((d) => d.id) ?? []);
  };
  const pickMenu = (id: string) => {
    setMenuId(id);
    setDrinks(menus.find((m) => m.id === id)?.drinks.map((d) => d.id) ?? []);
  };
  const typeItems = useMemo(
    () =>
      typeChoices.map((q) => ({
        id: q,
        label: t(`qtype.${q}`),
        hint: CLAUDE_ONLY_TYPES.includes(q as QuestionType)
          ? t("claudeOnlyHint")
          : OPTIONAL_DATA_TYPES.includes(q as QuestionType)
            ? t("optionalDataHint")
            : undefined,
      })),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [superAdmin],
  );

  async function submit() {
    setError(null);
    const questionCount = Number(count);
    const passPercent = Number(pass);
    if (!menu) return setError(t("pickMenu"));
    if (!title.trim()) return setError(t("pickTitle"));
    if (!drinks.length) return setError(t("pickDrinks"));
    if (!Number.isInteger(questionCount) || questionCount < 1 || questionCount > 100) return setError(t("pickCount"));
    if (!types.length) return setError(t("pickTypes"));
    if (!Number.isInteger(passPercent) || passPercent < 1 || passPercent > 100) return setError(t("pickPass"));
    if (!ticked.length) return setError(t("pickPeople"));
    setBusy(true);
    const result = await createExam({
      outletId,
      menuId,
      title: title.trim(),
      recipeIds: drinks,
      questionCount,
      questionTypes: types as QuestionType[],
      multiPercent: multi,
      timeLimit,
      passPercent,
      openDays,
      maxAttempts: attempts,
      people: ticked,
    });
    if (!result.ok) {
      setBusy(false);
      return setError(t("saveFailed"));
    }
    router.push(`/exams/${result.id}/edit`);
  }

  if (!outletsWithMenus.length) {
    return (
      <div className={`${cardClass} flex flex-col gap-3 text-sm`}>
        <p>{t("noMenus")}</p>
        <Link href="/exams" className={secondaryButton + " self-start"}>
          {t("back")}
        </Link>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <section className={`${cardClass} flex flex-col gap-4`}>
        <label className="flex flex-col gap-1.5">
          <span className={labelClass}>{t("outlet")}</span>
          <select className={inputClass} value={outletId} onChange={(e) => pickOutlet(e.target.value)}>
            {outletsWithMenus.map((o) => (
              <option key={o.id} value={o.id}>
                {o.name}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1.5">
          <span className={labelClass}>{t("menu")}</span>
          <select className={inputClass} value={menuId} onChange={(e) => pickMenu(e.target.value)}>
            {outletMenus.map((m) => (
              <option key={m.id} value={m.id}>
                {m.name}
              </option>
            ))}
          </select>
          <span className={mutedText}>{t("menuHint")}</span>
        </label>
        <div className="flex flex-col gap-1.5">
          <span className={labelClass}>{t("drinksLabel", { count: drinks.length })}</span>
          <TickList items={menu?.drinks ?? []} ticked={drinks} onChange={setDrinks} />
        </div>
      </section>

      <section className={`${cardClass} flex flex-col gap-4`}>
        <label className="flex flex-col gap-1.5">
          <span className={labelClass}>{t("titleLabel")}</span>
          <input className={inputClass} value={title} maxLength={100} placeholder={menu ? `${menu.name}` : ""} onChange={(e) => setTitle(e.target.value)} />
        </label>
        <label className="flex flex-col gap-1.5">
          <span className={labelClass}>{t("countLabel")}</span>
          <input className={`${inputClass} max-w-32`} type="number" inputMode="numeric" min={1} max={100} value={count} onChange={(e) => setCount(e.target.value)} />
        </label>
        <div className="flex flex-col gap-1.5">
          <span className={labelClass}>{t("typesLabel", { count: types.length })}</span>
          <span className={mutedText}>{t("typesHint")}</span>
          <TickList items={typeItems} ticked={types} onChange={setTypes} />
        </div>
        <div className="flex flex-col gap-1.5">
          <span className={labelClass}>{t("multiLabel")}</span>
          <Chips values={MULTI_PERCENTS} value={multi} onChange={setMulti} label={(v) => `${v}%`} />
          <span className={mutedText}>{t("multiHint")}</span>
        </div>
      </section>

      <section className={`${cardClass} flex flex-col gap-4`}>
        <div className="flex flex-col gap-1.5">
          <span className={labelClass}>{t("timeLabel")}</span>
          <Chips values={TIME_LIMITS} value={timeLimit} onChange={setTimeLimit} label={(v) => t("minutes", { count: v })} />
        </div>
        <label className="flex flex-col gap-1.5">
          <span className={labelClass}>{t("passLabel")}</span>
          <span className="flex items-center gap-2">
            <input className={`${inputClass} max-w-24`} type="number" inputMode="numeric" min={1} max={100} value={pass} onChange={(e) => setPass(e.target.value)} />
            <span>%</span>
          </span>
        </label>
        <div className="flex flex-col gap-1.5">
          <span className={labelClass}>{t("openLabel")}</span>
          <Chips values={OPEN_DAYS} value={openDays} onChange={setOpenDays} label={(v) => t("days", { count: v })} />
          <span className={mutedText}>{t("openHint")}</span>
        </div>
        <div className="flex flex-col gap-1.5">
          <span className={labelClass}>{t("attemptsLabel")}</span>
          <Chips values={MAX_ATTEMPTS} value={attempts} onChange={setAttempts} label={(v) => t("times", { count: v })} />
          <span className={mutedText}>{t("attemptsHint")}</span>
        </div>
      </section>

      <section className={`${cardClass} flex flex-col gap-2`}>
        <span className={labelClass}>{t("peopleLabel", { count: ticked.length })}</span>
        {people === null ? (
          <p className={mutedText}>{t("loading")}</p>
        ) : people.length === 0 ? (
          <p className={mutedText}>{t("noPeople")}</p>
        ) : (
          <TickList items={people.map((p) => ({ id: p.id, label: p.full_name }))} ticked={ticked} onChange={setTicked} />
        )}
      </section>

      {error && <p className={errorText}>{error}</p>}
      <div className="flex flex-wrap gap-2">
        <button type="button" className={primaryButton} disabled={busy} onClick={submit}>
          {busy ? t("saving") : t("createDraft")}
        </button>
        <Link href="/exams" className={secondaryButton}>
          {t("cancel")}
        </Link>
      </div>
      <p className={mutedText}>{superAdmin ? t("createHintClaude") : t("createHintAi")}</p>
    </div>
  );
}
