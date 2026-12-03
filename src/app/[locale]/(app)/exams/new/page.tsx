import { getTranslations, setRequestLocale } from "next-intl/server";
import { NewExamForm, type MenuOption } from "@/components/exams/NewExamForm";
import { PageHeader } from "@/components/ui/PageHeader";
import { getCurrentUser } from "@/lib/auth/currentUser";
import { loadRecipes } from "@/lib/menus/recipes";
import { createClient } from "@/lib/supabase/server";

/** New exam (Admin / Manager): outlet, published menu, drinks, settings, who sits it. */
export default async function NewExamPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("Exams");
  const r = await getTranslations("Recipes");
  const user = await getCurrentUser();
  if (!user) return null;
  if (user.role === "BARISTA") {
    return <p className="rounded-[20px] bg-white p-6 text-sm">{t("noPermission")}</p>;
  }
  const supabase = await createClient();
  const outletIds = user.outlets.map((o) => o.id);
  const { data: menus } = outletIds.length
    ? await supabase
        .from("menus")
        .select("id, name, outlet_id, menu_items(recipe_id, sort_order)")
        .eq("status", "PUBLISHED")
        .in("outlet_id", outletIds)
        .order("published_at", { ascending: false })
    : { data: [] };
  const recipeIds = [...new Set((menus ?? []).flatMap((m) => m.menu_items.map((i) => i.recipe_id)))];
  const recipes = recipeIds.length ? await loadRecipes(supabase, { recipeIds }) : new Map();

  const options: MenuOption[] = (menus ?? []).map((m) => ({
    id: m.id,
    name: m.name,
    outletId: m.outlet_id,
    drinks: [...m.menu_items]
      .sort((a, b) => a.sort_order - b.sort_order)
      .flatMap((i) => {
        const recipe = recipes.get(i.recipe_id);
        if (!recipe) return [];
        const temp = recipe.temperature ? ` (${r(`temp.${recipe.temperature}`)})` : "";
        return [{ id: i.recipe_id, label: `${recipe.productName}${temp}` }];
      }),
  }));

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title={t("newTitle")} note={t("newNote")} />
      <NewExamForm outlets={user.outlets} menus={options} superAdmin={user.role === "ADMIN"} />
    </div>
  );
}
