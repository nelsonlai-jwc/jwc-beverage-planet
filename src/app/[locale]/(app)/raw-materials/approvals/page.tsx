import { getFormatter, getTranslations, setRequestLocale } from "next-intl/server";
import { ApprovalList, type ApprovalCard } from "@/components/materials/ApprovalList";
import { SectionTabs, inputClass, secondaryButtonClass } from "@/components/materials/ui";
import { divide, formatMoney, formatUnitCost } from "@/lib/materials/decimal";
import { getViewer } from "@/lib/materials/viewer";

function unitCostText(price: number | undefined, quantity: number, unit: string) {
  if (price === undefined) return null;
  const value = divide(String(price), String(quantity));
  return value && value !== "DIV_ZERO" ? `RM${formatUnitCost(value)} / ${unit}` : null;
}

// Request types for the filter; "edit" and "archive" are the two kinds of change request.
const TYPES = ["material", "pack", "price", "packaging", "packagingPrice", "edit", "archive"] as const;

export default async function ApprovalsPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ q?: string; type?: string }>;
}) {
  const { locale } = await params;
  const query = await searchParams;
  const search = query.q?.trim().toLowerCase() ?? "";
  const type = (TYPES as readonly string[]).includes(query.type ?? "") ? query.type : undefined;
  setRequestLocale(locale);
  const t = await getTranslations("RawMaterials");
  const format = await getFormatter();
  const { supabase, role, outletAdmin } = await getViewer();

  if (role !== "ADMIN" && !outletAdmin) {
    return <p className="rounded-[20px] bg-white p-6 text-sm text-[#3d3f3a]">{t("noAccess")}</p>;
  }

  const [all, allowed] = await Promise.all([
    Promise.all([
      supabase
        .from("materials")
        .select(
          "id, name, brand, no_brand, created_by, updated_at, material_types(name), material_packs!material_packs_material_id_fkey(id, pack_quantity, unit, status, material_price_versions(price, free_reason, status))",
        )
        .eq("status", "PENDING")
        .order("updated_at"),
      supabase
        .from("material_packs")
        .select(
          "id, pack_quantity, unit, description, created_by, updated_at, materials!material_packs_material_id_fkey!inner(id, name, brand, status), material_price_versions(price, status)",
        )
        .eq("status", "PENDING")
        .eq("materials.status", "APPROVED"),
      supabase
        .from("material_price_versions")
        .select(
          "id, price, free_reason, created_by, updated_at, pack_quantity, unit, material_packs!inner(id, pack_quantity, unit, status, material_id, materials!material_packs_material_id_fkey(id, name, brand, cost_pack_id), material_price_versions(price, status))",
        )
        .eq("status", "PENDING")
        .eq("material_packs.status", "APPROVED"),
      supabase
        .from("packaging_items")
        .select("id, name, brand, created_by, updated_at, packaging_prices(price_per_piece, free_reason, status)")
        .eq("status", "PENDING"),
      supabase
        .from("packaging_prices")
        .select(
          "id, price_per_piece, free_reason, created_by, updated_at, packaging_items!inner(id, name, brand, status, packaging_prices(price_per_piece, status))",
        )
        .eq("status", "PENDING")
        .eq("packaging_items.status", "APPROVED"),
      supabase
        .from("change_requests")
        .select("id, entity_type, entity_id, action, changes, old_values, reason, requested_by, created_at")
        .in("entity_type", ["MATERIAL", "PACKAGING_ITEM"])
        .eq("status", "PENDING")
        .order("created_at"),
    ]),
    // An outlet Admin sees only requests from people of their outlets (the ones they can approve).
    outletAdmin ? supabase.rpc("approvable_requester_ids").then(({ data }) => new Set(data ?? [])) : null,
  ]);
  const canApprove = (requester: string) => !allowed || allowed.has(requester);
  const [materials, packs, prices, packagingItems, packagingPrices, requests] = [
    { data: all[0].data?.filter((row) => canApprove(row.created_by)) },
    { data: all[1].data?.filter((row) => canApprove(row.created_by)) },
    { data: all[2].data?.filter((row) => canApprove(row.created_by)) },
    { data: all[3].data?.filter((row) => canApprove(row.created_by)) },
    { data: all[4].data?.filter((row) => canApprove(row.created_by)) },
    { data: all[5].data?.filter((row) => canApprove(row.requested_by)) },
  ];

  // Who submitted each request: Admins can read every profile.
  const requesterIds = [
    ...new Set([
      ...(materials.data ?? []).map((row) => row.created_by),
      ...(packs.data ?? []).map((row) => row.created_by),
      ...(prices.data ?? []).map((row) => row.created_by),
      ...(packagingItems.data ?? []).map((row) => row.created_by),
      ...(packagingPrices.data ?? []).map((row) => row.created_by),
      ...(requests.data ?? []).map((row) => row.requested_by),
    ]),
  ];
  const { data: people } = requesterIds.length
    ? await supabase.from("profiles").select("id, full_name").in("id", requesterIds)
    : { data: [] };
  const personName = new Map((people ?? []).map((p) => [p.id, p.full_name]));
  const requestedBy = (id: string) => t("requestedBy", { name: personName.get(id) ?? "—" });
  // Last time the request was submitted, in Malaysia time.
  const requestedAt = (value: string) =>
    t("requestedAt", {
      date: format.dateTime(new Date(value), { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Kuala_Lumpur" }),
    });

  const requestRows = await Promise.all(
    (requests.data ?? []).map(async (request) => {
      const entity = request.entity_type as "MATERIAL" | "PACKAGING_ITEM";
      const isMaterial = entity === "MATERIAL";
      const { data: item } = isMaterial
        ? await supabase.from("materials").select("name, brand").eq("id", request.entity_id).maybeSingle()
        : await supabase.from("packaging_items").select("name, brand").eq("id", request.entity_id).maybeSingle();
      return {
        ...request,
        title: item?.name ?? "",
        subtitle: item?.brand ?? "",
        href: isMaterial ? `/raw-materials/${request.entity_id}` : `/raw-materials/packaging/${request.entity_id}`,
      };
    }),
  );

  const priceRows = (prices.data ?? []).map((row) => ({
    ...row,
    pack: row.material_packs,
    current: row.material_packs.material_price_versions.find((p) => p.status === "APPROVED")?.price ?? null,
  }));
  const packagingPriceRows = (packagingPrices.data ?? []).map((row) => ({
    ...row,
    item: row.packaging_items,
    current: row.packaging_items.packaging_prices.find((p) => p.status === "APPROVED")?.price_per_piece ?? null,
  }));

  const total =
    (materials.data?.length ?? 0) +
    (packs.data?.length ?? 0) +
    priceRows.length +
    (packagingItems.data?.length ?? 0) +
    packagingPriceRows.length +
    requestRows.length;

  const kinds = {
    material: t("approvalKinds.material"),
    pack: t("approvalKinds.pack"),
    price: t("approvalKinds.price"),
    packaging: t("approvalKinds.packaging"),
    packagingPrice: t("approvalKinds.packagingPrice"),
    edit: t("approvalKinds.edit"),
    archive: t("approvalKinds.archive"),
  };
  const money = (value: number | null | undefined) => (value == null ? null : `RM${formatMoney(value)}`);
  const change = (oldPrice: number | null, newPrice: number) =>
    oldPrice
      ? `${money(oldPrice)} → ${money(newPrice)} (${newPrice >= oldPrice ? "+" : ""}${(((newPrice - oldPrice) / oldPrice) * 100).toFixed(1)}%)`
      : money(newPrice);
  // One line under the name: type · brand · pack / price · who · when.
  const meta = (...parts: (string | null | undefined | false)[]) => parts.filter(Boolean).join(" · ");

  type Row = ApprovalCard & { type: (typeof TYPES)[number]; brand: string };
  const rows: Row[] = [
    ...(materials.data ?? []).map((material) => {
      const pack = material.material_packs.find((p) => p.status === "PENDING");
      const price = pack?.material_price_versions.find((p) => p.status === "PENDING");
      const brand = material.no_brand ? t("noBrand") : (material.brand ?? "");
      return {
        kind: "material" as const,
        type: "material" as const,
        id: material.id,
        name: material.name,
        brand,
        label: kinds.material,
        href: `/raw-materials/${material.id}`,
        meta: meta(
          kinds.material,
          brand,
          material.material_types?.name,
          pack && `${pack.pack_quantity} ${pack.unit}`,
          price ? money(price.price) : t("noApprovedCost"),
          pack && price && unitCostText(price.price, pack.pack_quantity, pack.unit),
          requestedBy(material.created_by),
          requestedAt(material.updated_at),
        ),
      };
    }),
    ...(packs.data ?? []).map((pack) => {
      const price = pack.material_price_versions.find((p) => p.status === "PENDING");
      return {
        kind: "pack" as const,
        type: "pack" as const,
        id: pack.id,
        name: pack.materials.name,
        brand: pack.materials.brand ?? "",
        label: kinds.pack,
        href: `/raw-materials/${pack.materials.id}`,
        meta: meta(
          kinds.pack,
          pack.materials.brand,
          `${pack.pack_quantity} ${pack.unit}`,
          money(price?.price),
          unitCostText(price?.price, pack.pack_quantity, pack.unit),
          requestedBy(pack.created_by),
          requestedAt(pack.updated_at),
        ),
      };
    }),
    ...priceRows.map((row) => {
      const sizeChanged =
        row.pack_quantity !== null && row.unit !== null && (row.pack_quantity !== row.pack.pack_quantity || row.unit !== row.pack.unit);
      return {
        kind: "price" as const,
        type: "price" as const,
        id: row.id,
        name: row.pack.materials.name,
        brand: row.pack.materials.brand ?? "",
        label: kinds.price,
        href: `/raw-materials/${row.pack.materials.id}`,
        meta: meta(
          kinds.price,
          row.pack.materials.brand,
          sizeChanged
            ? `${row.pack.pack_quantity} ${row.pack.unit} → ${row.pack_quantity} ${row.unit}`
            : `${row.pack.pack_quantity} ${row.pack.unit}`,
          change(row.current, row.price),
          requestedBy(row.created_by),
          requestedAt(row.updated_at),
        ),
      };
    }),
    ...(packagingItems.data ?? []).map((item) => {
      const price = item.packaging_prices.find((p) => p.status === "PENDING");
      return {
        kind: "packaging" as const,
        type: "packaging" as const,
        id: item.id,
        name: item.name,
        brand: item.brand ?? "",
        label: kinds.packaging,
        href: `/raw-materials/packaging/${item.id}`,
        meta: meta(
          kinds.packaging,
          item.brand,
          price ? `${money(price.price_per_piece)} / ${t("piece")}` : t("noApprovedCost"),
          requestedBy(item.created_by),
          requestedAt(item.updated_at),
        ),
      };
    }),
    ...packagingPriceRows.map((row) => ({
      kind: "packagingPrice" as const,
      type: "packagingPrice" as const,
      id: row.id,
      name: row.item.name,
      brand: row.item.brand ?? "",
      label: kinds.packagingPrice,
      href: `/raw-materials/packaging/${row.item.id}`,
      meta: meta(
        kinds.packagingPrice,
        row.item.brand,
        `${change(row.current, row.price_per_piece)} / ${t("piece")}`,
        requestedBy(row.created_by),
        requestedAt(row.updated_at),
      ),
    })),
    ...requestRows.map((row) => {
      const rowType = row.action === "EDIT" ? ("edit" as const) : ("archive" as const);
      return {
        kind: "change" as const,
        type: rowType,
        id: row.id,
        name: row.title,
        brand: row.subtitle,
        label: kinds[rowType],
        href: row.href,
        meta: meta(
          kinds[rowType],
          row.subtitle,
          row.reason && `${t("requests.reason")}: ${row.reason}`,
          requestedBy(row.requested_by),
          requestedAt(row.created_at),
        ),
      };
    }),
  ];
  // The badge keeps the full count; the filters only narrow what is listed.
  const shown = rows.filter(
    (row) =>
      (!type || row.type === type) &&
      (!search || row.name.toLowerCase().includes(search) || row.brand.toLowerCase().includes(search)),
  );
  // Carried into the detail page so Approve / Return come back to the same filters.
  const filterQuery = new URLSearchParams({
    from: "approvals",
    ...(query.q?.trim() ? { q: query.q.trim() } : {}),
    ...(type ? { type } : {}),
  }).toString();
  const cards: ApprovalCard[] = shown.map((row) => ({
    kind: row.kind,
    id: row.id,
    name: row.name,
    label: row.label,
    meta: row.meta,
    href: `${row.href}?${filterQuery}`,
  }));

  return (
    <div className="flex flex-col gap-6">
      <div className="flex min-w-0 flex-col gap-1.5">
        <h1 className="font-serif text-[26px] font-normal leading-tight md:text-[28px]">{t("title")}</h1>
        <p className="text-sm text-[#3d3f3a]">{t("intro")}</p>
      </div>
      <SectionTabs active="approvals" pending={total} />
      <p className="-mt-2 text-sm text-[#3d3f3a]">{t("approvalsIntro")}</p>

      {total === 0 && (
        <p className="rounded-[20px] bg-white p-6 text-sm text-[#3d3f3a]">{t("approvalsEmpty")}</p>
      )}

      {total > 0 && (
        <form key={JSON.stringify(query)} className="flex flex-wrap gap-2" action="">
          <label className="min-w-0 flex-1 basis-56">
            <span className="sr-only">{t("search")}</span>
            <input name="q" defaultValue={query.q ?? ""} placeholder={t("searchPlaceholder")} className={inputClass} />
          </label>
          <label className="basis-48">
            <span className="sr-only">{t("approvalType")}</span>
            <select name="type" defaultValue={type ?? ""} className={inputClass}>
              <option value="">{t("allApprovalTypes")}</option>
              {TYPES.map((key) => (
                <option key={key} value={key}>
                  {kinds[key]}
                </option>
              ))}
            </select>
          </label>
          <button className={secondaryButtonClass}>{t("apply")}</button>
        </form>
      )}
      {total > 0 && cards.length === 0 && (
        <p className="rounded-[20px] bg-white p-6 text-sm text-[#3d3f3a]">{t("approvalsNoMatch")}</p>
      )}
      {cards.length > 0 && <ApprovalList cards={cards} />}
    </div>
  );
}
