// Staff exams: question types, kinds and the three-language texts they are stored in.

/** Question types, in the order the new-exam form lists them. */
export const QUESTION_TYPES = [
  "PHOTO_EDIT",
  "PHOTO_REAL",
  "STEP_CHANGED",
  "AMOUNT_CHANGED",
  "INTRO_TAGS",
  "STEP_ORDER",
  "HOT_COLD",
  "SIMILAR",
  "INGREDIENT_DRINKS",
  "CALCULATION",
  "STEP_BLANK",
  "TRUE_FALSE",
  "PRICE_CATEGORY",
  "CUP_SERVING",
  "GARNISH",
  "STORAGE",
  "TASTE",
] as const;
export type QuestionType = (typeof QUESTION_TYPES)[number];
/** Questions the creator typed in. */
export type AnyQuestionType = QuestionType | "MANUAL";

/** Only Claude (asked by the Super Admin) makes edited-photo questions: the app cannot edit photos. */
export const CLAUDE_ONLY_TYPES: readonly QuestionType[] = ["PHOTO_EDIT"];
/** Types that need recipe fields that may still be empty; skipped when no drink has them. */
export const OPTIONAL_DATA_TYPES: readonly QuestionType[] = ["INTRO_TAGS", "CUP_SERVING", "GARNISH", "STORAGE", "TASTE"];

export type Kind = "SINGLE" | "MULTI";

export const TIME_LIMITS = [10, 15, 20, 30, 45, 60] as const;
export const OPEN_DAYS = [1, 3, 7, 14] as const;
export const MAX_ATTEMPTS = [1, 2, 3] as const;
export const MULTI_PERCENTS = [0, 20, 40, 60] as const;

/** A text in the three languages: English, Simplified Chinese, Malay. */
export type Text3 = { en: string; zh: string; ms: string };
export type TextLang = keyof Text3;

export type ExamOption = { id: string; text: Text3; fixed?: boolean };

export type ExamQuestion = {
  id: string;
  exam_id: string;
  position: number;
  kind: Kind;
  qtype: AnyQuestionType;
  stem: Text3;
  options: ExamOption[];
  correct: string[];
  points: number;
  recipe_id: string | null;
  source: string | null;
  source_photo_id: string | null;
  image_path: string | null;
  needs_photo_edit: boolean;
  edit_prompt: string | null;
};

export const QUESTION_COLUMNS =
  "id, exam_id, position, kind, qtype, stem, options, correct, points, recipe_id, source, source_photo_id, image_path, needs_photo_edit, edit_prompt";

export const EXAM_MEDIA_BUCKET = "exam-media";

/** The text key for an app locale. */
export function textLang(locale: string): TextLang {
  return locale === "zh-CN" ? "zh" : locale === "ms" ? "ms" : "en";
}

export function pick(text: Text3 | null | undefined, lang: TextLang) {
  return text?.[lang] || text?.en || "";
}

/** Option labels: A, B, C, … */
export const optionLetter = (index: number) => String.fromCharCode(65 + index);
