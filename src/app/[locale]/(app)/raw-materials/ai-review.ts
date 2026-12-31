"use server";

import { generateText, Output } from "ai";
import { z } from "zod";
import { AI_MODELS } from "@/lib/ai/models";
import { MATERIAL_RETURN_PRESETS } from "@/lib/materials/return-presets";
import { getViewer } from "@/lib/materials/viewer";
import type { ReviewKind } from "./actions";

// Issues come first so the verdict follows from them; each issue quotes its evidence.
const reviewSchema = z.object({
  issues: z.array(
    z.object({
      preset: z.enum(MATERIAL_RETURN_PRESETS),
      where: z.string(),
      evidence: z.string(),
      problem: z.string(),
    }),
  ),
  verdict: z.enum(["APPROVE", "CHECK", "RETURN"]),
  summary: z.string(),
  returnReason: z.string(),
});

export type MaterialAiReview = z.infer<typeof reviewSchema>;
export type MaterialAiReviewResult =
  | { ok: true; review: MaterialAiReview }
  | { ok: false; error: "NOT_ALLOWED" | "NOT_FOUND" | "AI_FAILED" };

const SYSTEM = `You are the purchasing reviewer of a cafe chain. An Admin is about to approve or return a raw material or packaging request (a new item, a new pack size, a price change, or an edit / delete request). Do a first-pass review to help the Admin; the Admin makes the final decision.

Check ONLY these problems. Each issue you report must use exactly one of these preset keys:
- naming: the name breaks the naming rule. Rule: brand words may stay in capitals; every other word is Title Case (first letter capital, the rest lowercase); a name is never all capitals. Only report words that clearly break this.
- duplicate: the item is clearly the same product as one in the "existing" list (same thing, same brand or both no brand), only written differently. Different flavours, sizes, grades or forms are NOT duplicates.
- wrongType: the material type clearly does not fit the item (e.g. milk under "Syrup"). "Other" is only a problem when one of the listed types clearly fits.
- packSize: the pack size or unit is clearly wrong for the product (e.g. a 1 L bottle entered as 1 g, a liquid in g when it is sold by volume is NOT a problem).
- price: the price is clearly unreasonable for this pack in Malaysia (RM), e.g. far off similar items in the "existing" list, or a likely typing error.
- brand: the brand is clearly wrong: a supplier, shop or product name put in the brand field, or "No brand" ticked although the name shows a brand.
- priceJump: a price change raises or lowers the price by a lot (about 30% or more) or the new price looks like a typing error. Ask the submitter to confirm the price.
- freeReason: the price is 0 and the reason is empty or does not explain why it is free.
- missingInfo: information the team truly needs is missing (e.g. an edit request that changes nothing useful, a delete request without a reason). Never report a missing photo, description, specification, ABV or Bx. missingInfo alone is never a reason to RETURN; it is CHECK at most.

These are NOT problems; never report them:
- Optional fields left empty.
- Wording or spelling you are only unsure about.
- Anything you are only guessing about.

Be strict about evidence and consistent between runs:
- Report an issue only if you can quote the exact text from the data that shows it ("evidence", copied as-is).
- When in doubt, do not report it. The same request must always get the same result.

Verdict (decide after listing issues):
- RETURN only when at least one issue is certain from its evidence.
- CHECK when every issue is a possible problem but not certain.
- APPROVE when there are no issues. Then issues is empty and returnReason is empty.

Output:
- "where" names the field, e.g. "Name", "Pack 1000 g", "Price".
- "problem" is one short sentence.
- summary: one short sentence.
- returnReason: if verdict is RETURN or CHECK, one short line per issue telling the submitter exactly what to fix (e.g. "Name: write Fresh Coriander, not FRESH CORIANDER"), no bullets or numbering; otherwise an empty string.
- Write summary, where, problem and returnReason in LANGUAGE.`;

type Supabase = Awaited<ReturnType<typeof getViewer>>["supabase"];

async function existingMaterials(supabase: Supabase, excludeId: string | null) {
  const [{ data: rows }, { data: costs }] = await Promise.all([
    supabase.from("materials").select("id, name, brand, no_brand, material_types(name)").eq("status", "APPROVED"),
    supabase.from("material_current_costs").select("material_id, pack_quantity, unit, price"),
  ]);
  const cost = new Map((costs ?? []).map((c) => [c.material_id, c]));
  return (rows ?? [])
    .filter((m) => m.id !== excludeId)
    .map((m) => {
      const c = cost.get(m.id);
      return [
        m.name,
        m.no_brand ? "no brand" : (m.brand ?? ""),
        m.material_types?.name ?? "",
        c?.price != null ? `RM${c.price} / ${c.pack_quantity} ${c.unit}` : "",
      ].join(" | ");
    });
}

async function existingPackaging(supabase: Supabase, excludeId: string | null) {
  const { data } = await supabase
    .from("packaging_items")
    .select("id, name, brand, packaging_prices(price_per_piece, status)")
    .eq("status", "APPROVED");
  return (data ?? [])
    .filter((p) => p.id !== excludeId)
    .map((p) => {
      const price = p.packaging_prices.find((x) => x.status === "APPROVED")?.price_per_piece;
      return [p.name, p.brand ?? "", price != null ? `RM${price} / piece` : ""].join(" | ");
    });
}

async function materialData(supabase: Supabase, id: string) {
  const { data } = await supabase
    .from("materials")
    .select(
      "id, name, brand, no_brand, specification, description, abv, bx, is_coffee_bean, origin, process, variety, material_types(name), material_packs!material_packs_material_id_fkey(pack_quantity, unit, status, material_price_versions(price, free_reason, status))",
    )
    .eq("id", id)
    .maybeSingle();
  return data;
}

/** Collects what the request is about, in plain JSON for the model. */
async function load(supabase: Supabase, kind: ReviewKind | "change", id: string) {
  const { data: types } = await supabase.from("material_types").select("name").eq("is_active", true);
  const typeList = (types ?? []).map((t) => t.name);

  if (kind === "material") {
    const m = await materialData(supabase, id);
    if (!m) return null;
    return {
      request: "New raw material",
      item: {
        name: m.name,
        brand: m.no_brand ? "(No brand ticked)" : m.brand,
        type: m.material_types?.name,
        specification: m.specification,
        description: m.description,
        abv: m.abv,
        bx: m.bx,
        coffeeBean: m.is_coffee_bean ? { origin: m.origin, process: m.process, variety: m.variety } : undefined,
        packs: m.material_packs
          .filter((p) => p.status === "PENDING")
          .map((p) => {
            const price = p.material_price_versions.find((v) => v.status === "PENDING");
            return {
              size: `${p.pack_quantity} ${p.unit}`,
              price: price ? `RM${price.price}` : null,
              freeReason: price?.free_reason ?? null,
            };
          }),
      },
      materialTypes: typeList,
      existing: await existingMaterials(supabase, m.id),
    };
  }

  if (kind === "pack") {
    const { data: pack } = await supabase
      .from("material_packs")
      .select("material_id, pack_quantity, unit, description, material_price_versions(price, free_reason, status)")
      .eq("id", id)
      .maybeSingle();
    if (!pack) return null;
    const m = await materialData(supabase, pack.material_id);
    if (!m) return null;
    const price = pack.material_price_versions.find((v) => v.status === "PENDING");
    return {
      request: "New pack size for an approved raw material",
      material: { name: m.name, brand: m.no_brand ? "(No brand)" : m.brand, type: m.material_types?.name },
      approvedPacks: m.material_packs
        .filter((p) => p.status === "APPROVED")
        .map((p) => {
          const v = p.material_price_versions.find((x) => x.status === "APPROVED");
          return `${p.pack_quantity} ${p.unit}${v ? ` = RM${v.price}` : ""}`;
        }),
      newPack: {
        size: `${pack.pack_quantity} ${pack.unit}`,
        description: pack.description,
        price: price ? `RM${price.price}` : null,
        freeReason: price?.free_reason ?? null,
      },
    };
  }

  if (kind === "price") {
    const { data: row } = await supabase
      .from("material_price_versions")
      .select(
        "price, free_reason, pack_quantity, unit, material_packs!inner(pack_quantity, unit, material_id, material_price_versions(price, status))",
      )
      .eq("id", id)
      .maybeSingle();
    if (!row) return null;
    const m = await materialData(supabase, row.material_packs.material_id);
    const old = row.material_packs.material_price_versions.find((v) => v.status === "APPROVED")?.price ?? null;
    return {
      request: "Price change of an approved pack",
      material: m ? { name: m.name, brand: m.no_brand ? "(No brand)" : m.brand, type: m.material_types?.name } : null,
      pack: `${row.material_packs.pack_quantity} ${row.material_packs.unit}`,
      newPackSize:
        row.pack_quantity != null && row.unit != null ? `${row.pack_quantity} ${row.unit}` : "(unchanged)",
      oldPrice: old != null ? `RM${old}` : null,
      newPrice: `RM${row.price}`,
      changePercent: old ? Math.round(((row.price - old) / old) * 1000) / 10 : null,
      freeReason: row.free_reason,
    };
  }

  if (kind === "packaging") {
    const { data: item } = await supabase
      .from("packaging_items")
      .select("id, name, brand, description, packaging_prices(price_per_piece, free_reason, status)")
      .eq("id", id)
      .maybeSingle();
    if (!item) return null;
    const price = item.packaging_prices.find((p) => p.status === "PENDING");
    return {
      request: "New packaging item (cups, lids, straws, bags...), priced per piece",
      item: {
        name: item.name,
        brand: item.brand,
        description: item.description,
        pricePerPiece: price ? `RM${price.price_per_piece}` : null,
        freeReason: price?.free_reason ?? null,
      },
      existing: await existingPackaging(supabase, item.id),
    };
  }

  if (kind === "packagingPrice") {
    const { data: row } = await supabase
      .from("packaging_prices")
      .select("price_per_piece, free_reason, packaging_items!inner(name, brand, packaging_prices(price_per_piece, status))")
      .eq("id", id)
      .maybeSingle();
    if (!row) return null;
    const old = row.packaging_items.packaging_prices.find((p) => p.status === "APPROVED")?.price_per_piece ?? null;
    return {
      request: "Price change of an approved packaging item (per piece)",
      item: { name: row.packaging_items.name, brand: row.packaging_items.brand },
      oldPrice: old != null ? `RM${old}` : null,
      newPrice: `RM${row.price_per_piece}`,
      changePercent: old ? Math.round(((row.price_per_piece - old) / old) * 1000) / 10 : null,
      freeReason: row.free_reason,
    };
  }

  const { data: request } = await supabase
    .from("change_requests")
    .select("entity_type, entity_id, action, changes, old_values, reason")
    .eq("id", id)
    .maybeSingle();
  if (!request) return null;
  const isMaterial = request.entity_type === "MATERIAL";
  const { data: item } = isMaterial
    ? await supabase.from("materials").select("name, brand").eq("id", request.entity_id).maybeSingle()
    : await supabase.from("packaging_items").select("name, brand").eq("id", request.entity_id).maybeSingle();
  return {
    request: `${request.action === "EDIT" ? "Edit" : "Delete"} request for an approved ${isMaterial ? "raw material" : "packaging item"}`,
    item,
    oldValues: request.old_values,
    newValues: request.changes,
    reason: request.reason,
    materialTypes: isMaterial ? typeList : undefined,
    existing:
      request.action === "EDIT"
        ? isMaterial
          ? await existingMaterials(supabase, request.entity_id)
          : await existingPackaging(supabase, request.entity_id)
        : undefined,
  };
}

/** Admin: AI first-pass review of one pending raw material request. Nothing is stored. */
export async function aiReviewMaterialRequest(
  kind: ReviewKind | "change",
  id: string,
  locale: string,
): Promise<MaterialAiReviewResult> {
  const { supabase, role, outletAdmin } = await getViewer();
  if (role !== "ADMIN" && !outletAdmin) return { ok: false, error: "NOT_ALLOWED" };

  const input = await load(supabase, kind, id);
  if (!input) return { ok: false, error: "NOT_FOUND" };
  const language = locale === "zh-CN" ? "Simplified Chinese" : locale === "ms" ? "Malay" : "English";

  for (const model of AI_MODELS) {
    try {
      const { output } = await generateText({
        model,
        system: SYSTEM.replace("LANGUAGE", language),
        prompt: `Review this request. Data (JSON):\n${JSON.stringify(input, null, 1)}`,
        output: Output.object({ schema: reviewSchema }),
        temperature: 0,
        // Reasoning models (e.g. Gemini 2.5 Flash) spend part of this on thinking.
        maxOutputTokens: 8000,
      });
      console.info("Material AI review done with", model);
      if (output.issues.length === 0) return { ok: true, review: { ...output, verdict: "APPROVE", returnReason: "" } };
      // Missing information alone is "please check", never "suggest return".
      if (output.verdict === "RETURN" && output.issues.every((issue) => issue.preset === "missingInfo")) {
        return { ok: true, review: { ...output, verdict: "CHECK" } };
      }
      return { ok: true, review: output };
    } catch (error) {
      console.error("Material AI review failed with", model, error);
    }
  }
  return { ok: false, error: "AI_FAILED" };
}
