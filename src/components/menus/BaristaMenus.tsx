import type { ReactNode } from "react";
import { useFormatter, useTranslations } from "next-intl";
import { cardClass, mutedText } from "@/components/ui/styles";
import { categoryLabel, groupByCategory, type FlatCategory } from "@/lib/menus/categories";
import type { MenuRecipe } from "@/lib/menus/recipes";
import { RecipeName } from "@/components/recipes/RecipeName";
import { Link } from "@/i18n/navigation";
import { ScrollToMenuItem } from "./ScrollToMenuItem";

type Menu = {
  id: string;
  name: string;
  categories: FlatCategory[];
  items: { price: number; categoryId: string | null; recipe: MenuRecipe | null }[];
};

export function BaristaMenus({ menus }: { menus: Menu[] }) {
  const t = useTranslations("Menus");
  const format = useFormatter();

  if (menus.length === 0) {
    return <p className={`${cardClass} text-sm`}>{t("noPublishedMenus")}</p>;
  }

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <ScrollToMenuItem />
      {menus.map((menu) => (
        <section key={menu.id} className={`${cardClass} flex flex-col gap-3`} aria-label={menu.name}>
          <h2 className="text-lg font-semibold">{menu.name}</h2>
          {groupByCategory(menu.items, menu.categories).map((group) => (
            <div key={group.category?.id ?? "none"} className="flex flex-col gap-1">
              {menu.categories.length > 0 && (
                <h3 className="pt-1 text-sm font-semibold text-[#3d3f3a]">
                  {group.category ? categoryLabel(group.category) : t("uncategorized")}
                </h3>
              )}
              <ul className="flex flex-col divide-y divide-black/10">
                {group.items.map((item, index) => (
                  <li key={item.recipe?.id ?? index} id={item.recipe ? `item-${menu.id}-${item.recipe.id}` : undefined}>
                    <MenuRow recipeId={item.recipe?.id} menuId={menu.id}>
                    <div className="flex min-w-0 flex-col">
                      <span className="font-semibold">
                        {item.recipe ? <RecipeName name={item.recipe.productName} temperature={item.recipe.temperature} /> : "—"}
                      </span>
                      {item.recipe && (
                        <span className={mutedText}>
                          {[
                            item.recipe.style && t(`styles.${item.recipe.style}`),
                          ]
                            .filter(Boolean)
                            .join(" · ")}
                        </span>
                      )}
                    </div>
                    <span className="shrink-0 text-sm font-semibold">
                      {format.number(item.price, { style: "currency", currency: "MYR" })}
                    </span>
                    </MenuRow>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </section>
      ))}
    </div>
  );
}

// Tapping a drink opens its SOP; the SOP's back link returns here (see recipes/[recipeId]/page.tsx).
function MenuRow({ recipeId, menuId, children }: { recipeId?: string; menuId: string; children: ReactNode }) {
  const row = "flex items-center justify-between gap-3 py-2.5";
  if (!recipeId) return <div className={row}>{children}</div>;
  return (
    <Link href={`/recipes/${recipeId}?fromMenu=${menuId}`} className={`${row} hover:bg-black/5`}>
      {children}
    </Link>
  );
}
