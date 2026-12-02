"use client";

import { useTranslations } from "next-intl";
import { recipeNameText } from "@/components/recipes/RecipeName";
import { secondaryButton } from "@/components/ui/styles";
import { categoryLabel, groupByCategory, type FlatCategory } from "@/lib/menus/categories";
import type { BeverageTemp } from "@/lib/recipes/types";

type Item = { recipeId: string; price: number | null; categoryId: string | null };

/**
 * Downloads the published menu as plain text (for the POS or for AI menu design):
 * menu name, outlet, then each category with "Name (Temp) - MYR price" lines and the
 * drink's introduction indented underneath when it has one (Nelson, 2026-12-02).
 */
export function ExportMenuTxt({
  menuName,
  outletName,
  items,
  categories,
  names,
  temps,
  intros,
}: {
  menuName: string;
  outletName: string;
  // The published items, in menu order.
  items: Item[];
  categories: FlatCategory[];
  names: Record<string, string>;
  temps: Record<string, BeverageTemp | null>;
  intros: Record<string, string | null>;
}) {
  const t = useTranslations("Menus");
  const tr = useTranslations("Recipes");

  function download() {
    const lines = [menuName, outletName];
    for (const group of groupByCategory(items, categories)) {
      lines.push("", `[${group.category ? categoryLabel(group.category).replaceAll(" › ", " > ") : t("uncategorized")}]`);
      for (const item of group.items) {
        const temp = temps[item.recipeId];
        const name = recipeNameText(names[item.recipeId] ?? "—", temp ? tr(`temp.${temp}`) : null);
        const price = item.price === null ? "-" : Number(item.price).toFixed(2);
        lines.push(`${name} - MYR ${price}`);
        const intro = intros[item.recipeId]?.trim();
        if (intro) lines.push(...intro.split(/\r?\n/).map((line) => `  ${line}`));
      }
    }
    const blob = new Blob([lines.join("\n") + "\n"], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${menuName}-${outletName}.txt`.replace(/[\\/:*?"<>|]/g, "_");
    link.click();
    URL.revokeObjectURL(url);
  }

  return (
    <button type="button" onClick={download} className={secondaryButton} disabled={items.length === 0}>
      {t("exportTxt")}
    </button>
  );
}
