// Ingredient letters: the 1st ingredient is A, the 2nd B, … the 27th AA. Steps refer
// to ingredients as [A], [B]; the SOP shows the letter next to each ingredient.

const TOKEN = /\[([A-Z]{1,2})\]/g;

export function letterFor(index: number): string {
  const first = Math.floor(index / 26);
  const last = String.fromCharCode(65 + (index % 26));
  return first === 0 ? last : String.fromCharCode(64 + first) + last;
}

export function indexOfLetter(letter: string): number {
  if (letter.length === 1) return letter.charCodeAt(0) - 65;
  return (letter.charCodeAt(0) - 64) * 26 + (letter.charCodeAt(1) - 65);
}

/**
 * After ingredients are reordered or removed, rewrites [X] references in step text so
 * each still points at the same ingredient. A removed ingredient's reference becomes
 * its name.
 */
export function relabelSteps(
  instructions: string[],
  before: { key: string; name: string }[],
  after: { key: string }[],
): string[] {
  const newIndex = new Map(after.map((line, index) => [line.key, index]));
  return instructions.map((text) =>
    text.replace(TOKEN, (token, letter: string) => {
      const line = before[indexOfLetter(letter)];
      if (!line) return token;
      const index = newIndex.get(line.key);
      return index === undefined ? line.name : `[${letterFor(index)}]`;
    }),
  );
}

// Step references: a step can point at an earlier step as [1], [2] (its number).
const STEP_TOKEN = /\[(\d{1,3})\]/g;

/**
 * After steps are reordered or removed, rewrites [n] step references so each still
 * points at the same step. A reference to a removed step becomes its plain number.
 */
export function renumberStepReferences<T extends { key: string; instruction: string }>(before: T[], after: T[]): T[] {
  if (before.length === after.length && before.every((s, i) => s.key === after[i].key)) return after;
  const newNo = new Map(after.map((step, index) => [step.key, index + 1]));
  return after.map((step) => {
    const instruction = step.instruction.replace(STEP_TOKEN, (token, no: string) => {
      const target = before[Number(no) - 1];
      if (!target) return token;
      const next = newNo.get(target.key);
      return next === undefined ? no : `[${next}]`;
    });
    return instruction === step.instruction ? step : { ...step, instruction };
  });
}

type Part = { text: string } | { letter: string } | { step: number };

/**
 * Splits step text into plain parts, ingredient references and, when `stepNumbers`
 * is given (saved step number → number shown), step references, for display.
 */
export function splitReferences(text: string, count: number, stepNumbers?: Map<number, number>): Part[] {
  const matches = [...text.matchAll(TOKEN)].filter((m) => indexOfLetter(m[1]) < count).map((m) => ({
    index: m.index,
    length: m[0].length,
    part: { letter: m[1] } as Part,
  }));
  if (stepNumbers) {
    for (const m of text.matchAll(STEP_TOKEN)) {
      const shown = stepNumbers.get(Number(m[1]));
      if (shown !== undefined) matches.push({ index: m.index, length: m[0].length, part: { step: shown } });
    }
    matches.sort((a, b) => a.index - b.index);
  }
  const parts: Part[] = [];
  let last = 0;
  for (const m of matches) {
    if (m.index > last) parts.push({ text: text.slice(last, m.index) });
    parts.push(m.part);
    last = m.index + m.length;
  }
  if (last < text.length) parts.push({ text: text.slice(last) });
  return parts;
}
