import { generateText, Output } from "ai";
import { z } from "zod";
import { AI_MODELS } from "@/lib/ai/models";
import { describeDrink, drinkLabel, type DrinkFacts } from "./context";
import type { ExamOption, Kind, QuestionType, Text3 } from "./types";

/** One question to write: its type, kind and the drink(s) it is about. */
export type QuestionSpec = {
  n: number;
  qtype: QuestionType;
  kind: Kind;
  drinks: DrinkFacts[];
  /** PHOTO_REAL: the drink whose photo is shown (the asked drink or a similar one). */
  shown?: DrinkFacts;
};

export type NewQuestion = {
  n: number;
  qtype: QuestionType;
  kind: Kind;
  stem: Text3;
  options: ExamOption[];
  correct: string[];
  recipe_id: string | null;
  source: string | null;
  source_photo_id: string | null;
};

const MULTI_ONLY: QuestionType[] = ["INTRO_TAGS", "SIMILAR", "INGREDIENT_DRINKS"];
const SINGLE_ONLY: QuestionType[] = ["STEP_ORDER", "CALCULATION", "STEP_BLANK", "TRUE_FALSE", "PHOTO_REAL", "PHOTO_EDIT"];

// Small deterministic random numbers, so the same exam gets the same plan.
function seeded(seed: string) {
  let h = 2166136261;
  for (const c of seed) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return () => {
    h += 0x6d2b79f5;
    let t = h;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffled<T>(items: T[], random: () => number) {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

const baseName = (d: DrinkFacts) => d.name.trim().toLowerCase();
const otherTemp = (d: DrinkFacts, all: DrinkFacts[]) =>
  all.find((x) => x !== d && baseName(x) === baseName(d) && x.temperature !== d.temperature);
const sameCategory = (d: DrinkFacts, all: DrinkFacts[]) =>
  all.filter((x) => x !== d && x.category && x.category === d.category && baseName(x) !== baseName(d));

/** Drinks a question type can be asked about; empty when the data is missing. */
export function eligibleDrinks(type: QuestionType, drinks: DrinkFacts[]): DrinkFacts[] {
  switch (type) {
    case "PHOTO_EDIT":
    case "PHOTO_REAL":
      return drinks.filter((d) => d.photoIds.length);
    case "STEP_CHANGED":
    case "STEP_BLANK":
      return drinks.filter((d) => d.steps.length >= 1);
    case "STEP_ORDER":
      return drinks.filter((d) => d.steps.length >= 3);
    case "AMOUNT_CHANGED":
    case "CALCULATION":
      return drinks.filter((d) => d.ingredients.some((i) => i.quantity != null));
    case "INTRO_TAGS":
      return drinks.filter((d) => d.introduction || d.tags.length);
    case "HOT_COLD":
      return drinks.filter((d) => otherTemp(d, drinks));
    case "SIMILAR":
      return drinks.filter((d) => sameCategory(d, drinks).length);
    case "INGREDIENT_DRINKS":
      return drinks.length >= 3 ? drinks : [];
    case "TRUE_FALSE":
      return drinks;
    case "PRICE_CATEGORY":
      return drinks.filter((d) => d.price != null || d.category);
    case "CUP_SERVING":
      return drinks.filter((d) => d.cupType || d.servingSize);
    case "GARNISH":
      return drinks.filter((d) => d.garnish);
    case "STORAGE":
      return drinks.filter((d) => d.storage || d.shelfLife);
    case "TASTE":
      return drinks.filter((d) => d.tastingNotes || d.taste);
  }
}

/** The spec of one question about a drink, with the other drinks it needs. */
export function specFor(
  n: number,
  qtype: QuestionType,
  kind: Kind,
  drink: DrinkFacts,
  drinks: DrinkFacts[],
  drinkOrder: DrinkFacts[] = drinks,
): QuestionSpec {
  const related =
    qtype === "HOT_COLD"
      ? [otherTemp(drink, drinks)].filter((d): d is DrinkFacts => !!d)
      : qtype === "SIMILAR"
        ? sameCategory(drink, drinks).slice(0, 2)
        : qtype === "INGREDIENT_DRINKS"
          ? drinkOrder.filter((d) => d !== drink).slice(0, 5)
          : [];
  const spec: QuestionSpec = { n, qtype, kind: MULTI_ONLY.includes(qtype) ? "MULTI" : SINGLE_ONLY.includes(qtype) ? "SINGLE" : kind, drinks: [drink, ...related] };
  if (qtype === "PHOTO_REAL") {
    const others = drinks.filter((d) => d !== drink && d.photoIds.length && baseName(d) !== baseName(drink));
    const similar = sameCategory(drink, drinks).filter((d) => d.photoIds.length);
    const pool = similar.length ? similar : others;
    spec.shown = pool.length && (n + drink.name.length) % 2 === 0 ? pool[n % pool.length] : drink;
  }
  return spec;
}

/**
 * The plan for questions from..from+count-1 of an exam: types in turn (only those
 * with data), drinks spread evenly, about multiPercent % multiple choice.
 */
export function planQuestions(
  exam: { id: string; question_types: string[]; multi_percent: number },
  drinks: DrinkFacts[],
  from: number,
  count: number,
  usedKinds: Kind[],
): QuestionSpec[] {
  const random = seeded(exam.id);
  const types = (exam.question_types as QuestionType[]).filter(
    (t) => t !== "PHOTO_EDIT" && eligibleDrinks(t, drinks).length,
  );
  if (!types.length || !drinks.length) return [];
  const typeOrder = shuffled(types, random);
  const drinkOrder = shuffled(drinks, random);
  const kinds = [...usedKinds];
  const specs: QuestionSpec[] = [];
  for (let n = from; n < from + count; n++) {
    const qtype = typeOrder[n % typeOrder.length];
    const eligible = eligibleDrinks(qtype, drinkOrder);
    const drink = eligible[(n * 7 + Math.floor(n / typeOrder.length)) % eligible.length];
    const multiShare = kinds.length ? kinds.filter((k) => k === "MULTI").length / kinds.length : 0;
    const kind: Kind = MULTI_ONLY.includes(qtype)
      ? "MULTI"
      : SINGLE_ONLY.includes(qtype)
        ? "SINGLE"
        : multiShare * 100 < exam.multi_percent
          ? "MULTI"
          : "SINGLE";
    kinds.push(kind);
    specs.push(specFor(n, qtype, kind, drink, drinks, drinkOrder));
  }
  return specs;
}

const TEMP: Record<string, Text3> = {
  HOT: { en: "Hot", zh: "热", ms: "Panas" },
  COLD: { en: "Cold", zh: "冷", ms: "Sejuk" },
  FROZEN: { en: "Frozen", zh: "冰沙", ms: "Ais Kisar" },
};
function name3(d: DrinkFacts): Text3 {
  const t = d.temperature ? TEMP[d.temperature] : null;
  return t
    ? { en: `${d.name} (${t.en})`, zh: `${d.name}（${t.zh}）`, ms: `${d.name} (${t.ms})` }
    : { en: d.name, zh: d.name, ms: d.name };
}

/** "Is this photo X?": made without AI from the recipe photos. */
export function photoRealQuestion(spec: QuestionSpec): NewQuestion {
  const asked = spec.drinks[0];
  const shown = spec.shown ?? asked;
  const n = name3(asked);
  const yes = shown === asked;
  return {
    n: spec.n,
    qtype: "PHOTO_REAL",
    kind: "SINGLE",
    stem: {
      en: `Is this photo the correct presentation of ${n.en}?`,
      zh: `这张照片是 ${n.zh} 的正确出品吗？`,
      ms: `Adakah foto ini persembahan yang betul bagi ${n.ms}?`,
    },
    options: [
      { id: "1", text: { en: "Yes", zh: "是", ms: "Ya" }, fixed: true },
      { id: "2", text: { en: "No", zh: "不是", ms: "Tidak" }, fixed: true },
    ],
    correct: [yes ? "1" : "2"],
    recipe_id: asked.recipeId,
    source: yes ? "Photo" : `Photo of ${drinkLabel(shown)}`,
    source_photo_id: shown.photoIds[0],
  };
}

const TYPE_GUIDE: Record<QuestionType, string> = {
  PHOTO_EDIT: "",
  PHOTO_REAL: "",
  STEP_CHANGED:
    "List all the drink's steps in the stem, but secretly change ONE detail in one step (an amount, a time, a temperature, an order, an action). SINGLE: ask which step is wrong (options: the step numbers, or 'All steps are correct'). MULTI: ask which statements about the listed steps are true.",
  AMOUNT_CHANGED:
    "List the drink's ingredients with amounts in the stem, with ONE amount slightly too much or too little. SINGLE: ask which ingredient amount is wrong. MULTI: ask which listed amounts are correct.",
  INTRO_TAGS:
    "Ask which statements about the drink are correct, based only on its introduction and tags; the wrong options are believable but not in the data.",
  STEP_ORDER:
    "Show the drink's steps shuffled and labelled (a, b, c, …) in the stem; options are possible orders (e.g. 'b → a → c → d'); exactly one is right.",
  HOT_COLD:
    "Compare the two temperature versions of the same drink (both given): ask what is different between them (ingredients, amounts, steps).",
  SIMILAR:
    "Compare the given similar drinks of the same menu category: ask which statements correctly describe how the first drink differs from the others (ingredients, amounts, steps).",
  INGREDIENT_DRINKS:
    "Name one ingredient used by the first drink and ask which of the given drinks use it; options are drink names (two or more correct, judged only from the given ingredient lists).",
  CALCULATION:
    "Ask how much of one ingredient is needed to make 2–5 cups of the drink at once; options are amounts with units; compute from the recipe amount.",
  STEP_BLANK: "Quote one step with one key action or detail replaced by ____ and ask what goes in the blank.",
  TRUE_FALSE:
    "One statement about the drink (true, or false by one detail). Exactly two options: True and False, in that order.",
  PRICE_CATEGORY: "Ask about the drink's menu price (MYR) or its menu category.",
  CUP_SERVING: "Ask about the drink's cup type or serving size.",
  GARNISH: "Ask about the drink's garnish.",
  STORAGE: "Ask about the drink's storage method or shelf life.",
  TASTE: "Ask about the drink's taste profile or tasting notes.",
};

const SYSTEM = `You write exam questions for baristas of a cafe chain in Malaysia, about the drinks on their outlet's current menu.

Rules:
- Use ONLY the drink data given. Never invent ingredients, amounts, steps, prices or facts. Wrong options must be believably wrong.
- Write the stem and every option in English ("en"), Simplified Chinese ("zh") and Malay ("ms"), with the same meaning. Keep drink names, numbers and units (g, ml, °C, s, MYR) unchanged in all three.
- SINGLE questions have exactly 4 options (TRUE_FALSE exactly 2) and exactly one correct option. A SINGLE question may sometimes use "All of the above" or "None of the above" as its LAST option (allOrNone true); never in MULTI questions.
- MULTI questions have 4 or 5 options, at least 2 correct and at least 1 wrong. Write "(Choose all that apply)" / "（多选）" / "(Pilih semua yang betul)" at the end of the stem.
- Make changes subtle but fair: a careful barista who knows the recipe must be able to answer.
- Options of one question must all be different. Do not reveal the answer in the stem.
- "evidence": copy, exactly as written, the piece of drink data that proves the correct answer (e.g. one ingredient line or one step).
- "source": where in the data the answer comes from, in English, short, e.g. "Step 3", "Ingredients", "Introduction", "Menu price".
- Questions must differ from each other and from the existing questions listed.`;

const text3 = z.object({ en: z.string(), zh: z.string(), ms: z.string() });
const schema = z.object({
  questions: z.array(
    z.object({
      n: z.number(),
      stem: text3,
      options: z.array(z.object({ text: text3, correct: z.boolean(), allOrNone: z.boolean() })),
      source: z.string(),
      evidence: z.string(),
    }),
  ),
});
type Written = z.infer<typeof schema>["questions"][number];

const norm = (s: string) => s.toLowerCase().replace(/[\s"“”'’`]+/g, " ").trim();

/** Checks one written question against its spec; returns it ready to store, or null. */
function accept(spec: QuestionSpec, q: Written): NewQuestion | null {
  const texts = [q.stem, ...q.options.map((o) => o.text)];
  if (texts.some((t) => !t.en.trim() || !t.zh.trim() || !t.ms.trim())) return null;
  const options = q.options;
  const correct = options.filter((o) => o.correct).length;
  if (spec.qtype === "TRUE_FALSE" ? options.length !== 2 : options.length < 4 || options.length > 6) return null;
  if (spec.kind === "SINGLE" ? correct !== 1 : correct < 2 || correct >= options.length) return null;
  if (new Set(options.map((o) => norm(o.text.en))).size !== options.length) return null;
  const allOrNone = options.findIndex((o) => o.allOrNone);
  if (allOrNone >= 0 && (spec.kind === "MULTI" || allOrNone !== options.length - 1 || options.filter((o) => o.allOrNone).length > 1)) {
    return null;
  }
  // The proof must really be in the given data.
  const evidence = norm(q.evidence);
  const data = norm(JSON.stringify(spec.drinks.map(describeDrink)));
  if (evidence.length < 3 || !data.includes(evidence)) return null;
  return {
    n: spec.n,
    qtype: spec.qtype,
    kind: spec.kind,
    stem: { en: q.stem.en.trim(), zh: q.stem.zh.trim(), ms: q.stem.ms.trim() },
    options: options.map((o, i) => ({
      id: String(i + 1),
      text: { en: o.text.en.trim(), zh: o.text.zh.trim(), ms: o.text.ms.trim() },
      ...(o.allOrNone || spec.qtype === "TRUE_FALSE" ? { fixed: true } : {}),
    })),
    correct: options.flatMap((o, i) => (o.correct ? [String(i + 1)] : [])),
    recipe_id: spec.drinks[0].recipeId,
    source: q.source.trim().slice(0, 200) || null,
    source_photo_id: null,
  };
}

/**
 * Writes the questions of the specs with the app's AI (free tier). Photo questions are
 * made without AI. Specs the AI got wrong are left out; the caller asks again.
 */
export async function writeQuestions(specs: QuestionSpec[], existingStems: string[]): Promise<NewQuestion[] | null> {
  const made: NewQuestion[] = specs.filter((s) => s.qtype === "PHOTO_REAL").map(photoRealQuestion);
  const forAi = specs.filter((s) => s.qtype !== "PHOTO_REAL");
  if (!forAi.length) return made;

  const drinks = [...new Map(forAi.flatMap((s) => s.drinks).map((d) => [d.key, d])).values()];
  const input = {
    drinks: drinks.map(describeDrink),
    existingQuestions: existingStems.slice(-40),
    write: forAi.map((s) => ({
      n: s.n,
      type: s.qtype,
      kind: s.kind,
      about: s.drinks.map((d) => d.key),
      how: TYPE_GUIDE[s.qtype],
    })),
  };
  for (const model of AI_MODELS) {
    try {
      const { output } = await generateText({
        model,
        system: SYSTEM,
        prompt: `Write one question for each item of "write" (keep its n). Data (JSON):\n${JSON.stringify(input)}`,
        output: Output.object({ schema }),
        temperature: 0.4,
        // Reasoning models (e.g. Gemini 2.5 Flash) spend part of this on thinking.
        maxOutputTokens: 16000,
      });
      console.info("Exam questions written with", model);
      for (const spec of forAi) {
        const q = output.questions.find((x) => x.n === spec.n);
        const ok = q ? accept(spec, q) : null;
        if (ok) made.push(ok);
        else console.warn("Exam question rejected", spec.qtype, spec.n);
      }
      return made;
    } catch (error) {
      console.error("Exam questions failed with", model, error);
    }
  }
  return made.length ? made : null;
}
