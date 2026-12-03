import type { SupabaseClient } from "@supabase/supabase-js";
import { flattenCategories, toCategory, CATEGORY_SELECT } from "@/lib/menus/categories";
import { letterFor } from "@/lib/recipes/letters";
import type { Database } from "@/types/database";

type Client = SupabaseClient<Database>;

/** One drink of an exam, as the question writer (AI or Claude) reads it. */
export type DrinkFacts = {
  key: string; // D1, D2, … (stable in one call)
  recipeId: string;
  name: string;
  temperature: string | null;
  style: string | null;
  category: string | null;
  price: number | null;
  introduction: string | null;
  tags: string[];
  cupType: string | null;
  servingSize: string | null;
  garnish: string | null;
  storage: string | null;
  shelfLife: string | null;
  tastingNotes: string | null;
  taste: string | null;
  ingredients: { letter: string; name: string; quantity: number | null; unit: string | null; notes: string | null }[];
  steps: string[];
  photoIds: string[];
};

const TEMP_EN: Record<string, string> = { HOT: "Hot", COLD: "Cold", FROZEN: "Frozen" };

/** "Matcha Latte Mizu (Cold)". */
export function drinkLabel(d: Pick<DrinkFacts, "name" | "temperature">) {
  return d.temperature ? `${d.name} (${TEMP_EN[d.temperature] ?? d.temperature})` : d.name;
}

const blank = (v: string | null | undefined) => (v && v.trim() ? v.trim() : null);

/**
 * The current approved recipe of each exam drink, with its menu price and category.
 * Step text says ingredient names instead of [A] codes, and "step n" instead of [n].
 */
export async function loadDrinkFacts(supabase: Client, menuId: string, recipeIds: string[]): Promise<DrinkFacts[]> {
  if (!recipeIds.length) return [];
  const [{ data: recipes }, { data: items }, { data: menu }] = await Promise.all([
    supabase.from("recipes").select("id, current_approved_version_id").in("id", recipeIds),
    supabase.from("menu_items").select("recipe_id, price, category_id, sort_order").eq("menu_id", menuId),
    supabase.from("menus").select("outlet_id").eq("id", menuId).maybeSingle(),
  ]);
  const versionIds = (recipes ?? []).flatMap((r) => (r.current_approved_version_id ? [r.current_approved_version_id] : []));
  if (!versionIds.length) return [];

  const [{ data: versions }, { data: ingredients }, { data: steps }, { data: media }, { data: categories }] =
    await Promise.all([
      supabase.from("recipe_versions").select("*").in("id", versionIds),
      supabase.from("recipe_ingredients").select("*").in("recipe_version_id", versionIds).order("sort_order"),
      supabase.from("recipe_steps").select("recipe_version_id, step_no, instruction").in("recipe_version_id", versionIds).order("step_no"),
      supabase.from("recipe_media").select("recipe_version_id, media_asset_id, sort_order").in("recipe_version_id", versionIds).order("sort_order"),
      menu ? supabase.from("menu_categories").select(CATEGORY_SELECT).eq("outlet_id", menu.outlet_id) : { data: [] },
    ]);

  const materialIds = [...new Set((ingredients ?? []).flatMap((i) => (i.material_id ? [i.material_id] : [])))];
  const prepIds = [...new Set((ingredients ?? []).flatMap((i) => (i.prep_recipe_id ? [i.prep_recipe_id] : [])))];
  const [{ data: materials }, { data: preps }] = await Promise.all([
    materialIds.length ? supabase.from("materials").select("id, name").in("id", materialIds) : { data: [] },
    prepIds.length ? supabase.from("recipes").select("id, current_approved_version_id").in("id", prepIds) : { data: [] },
  ]);
  const prepVersionIds = (preps ?? []).flatMap((p) => (p.current_approved_version_id ? [p.current_approved_version_id] : []));
  const { data: prepVersions } = prepVersionIds.length
    ? await supabase.from("recipe_versions").select("id, recipe_id, product_name").in("id", prepVersionIds)
    : { data: [] };

  const materialName = new Map((materials ?? []).map((m) => [m.id, m.name]));
  const prepName = new Map((prepVersions ?? []).map((v) => [v.recipe_id, v.product_name ?? "—"]));
  const flat = flattenCategories((categories ?? []).map(toCategory));
  const categoryPath = new Map(flat.map((c) => [c.id, c.path.join(" > ")]));
  const itemOf = new Map((items ?? []).map((i) => [i.recipe_id, i]));

  const facts: DrinkFacts[] = [];
  for (const recipeId of recipeIds) {
    const recipe = (recipes ?? []).find((r) => r.id === recipeId);
    const v = (versions ?? []).find((x) => x.id === recipe?.current_approved_version_id);
    if (!v) continue;
    const ing = (ingredients ?? [])
      .filter((i) => i.recipe_version_id === v.id)
      .map((i, index) => ({
        letter: letterFor(index),
        name: i.material_id ? (materialName.get(i.material_id) ?? "—") : (prepName.get(i.prep_recipe_id ?? "") ?? "—"),
        quantity: i.quantity == null ? null : Number(i.quantity),
        unit: i.unit,
        notes: blank(i.notes),
      }));
    const nameOf = new Map(ing.map((i) => [i.letter, i.name]));
    const ownSteps = (steps ?? []).filter((s) => s.recipe_version_id === v.id && s.instruction.trim());
    const taste = Object.entries(v)
      .filter(([key, value]) => key.startsWith("taste_") && value != null)
      .map(([key, value]) => `${key.slice(6)} ${value}/5`)
      .join(", ");
    const item = itemOf.get(recipeId);
    facts.push({
      key: "",
      recipeId,
      name: v.product_name ?? "—",
      temperature: v.temperature,
      style: v.style,
      category: item?.category_id ? (categoryPath.get(item.category_id) ?? null) : null,
      price: item ? Number(item.price) : null,
      introduction: blank(v.introduction),
      tags: v.tags ?? [],
      cupType: blank(v.cup_type),
      servingSize: blank(v.serving_size),
      garnish: blank(v.garnish),
      storage: blank(v.storage_method),
      shelfLife: blank(v.shelf_life),
      tastingNotes: blank(v.tasting_notes),
      taste: taste || null,
      ingredients: ing,
      steps: ownSteps.map(
        (s, index) =>
          `${index + 1}. ${s.instruction
            .replace(/\[([A-Z]{1,2})\]/g, (all, letter: string) => nameOf.get(letter) ?? all)
            .replace(/\[(\d{1,2})\]/g, "step $1")
            .replace(/\s+/g, " ")
            .trim()}`,
      ),
      photoIds: (media ?? []).filter((m) => m.recipe_version_id === v.id).map((m) => m.media_asset_id),
    });
  }
  // Menu order.
  facts.sort((a, b) => (itemOf.get(a.recipeId)?.sort_order ?? 0) - (itemOf.get(b.recipeId)?.sort_order ?? 0));
  facts.forEach((f, i) => (f.key = `D${i + 1}`));
  return facts;
}

/** What the question writer is given about one drink (no ids, no empty fields). */
export function describeDrink(d: DrinkFacts) {
  const entries: [string, unknown][] = [
    ["drink", d.key],
    ["name", drinkLabel(d)],
    ["style", d.style],
    ["menuCategory", d.category],
    ["priceMYR", d.price],
    ["introduction", d.introduction],
    ["tags", d.tags.length ? d.tags : null],
    ["cupType", d.cupType],
    ["servingSize", d.servingSize],
    ["garnish", d.garnish],
    ["storage", d.storage],
    ["shelfLife", d.shelfLife],
    ["tastingNotes", d.tastingNotes],
    ["taste", d.taste],
    [
      "ingredients",
      d.ingredients.map((i) =>
        [i.name, i.quantity != null ? `${i.quantity} ${i.unit ?? ""}`.trim() : null, i.notes].filter(Boolean).join(" — "),
      ),
    ],
    ["steps", d.steps],
  ];
  return Object.fromEntries(entries.filter(([, v]) => v != null && v !== ""));
}
