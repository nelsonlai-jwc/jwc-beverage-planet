-- Raw material / packaging CSV import can submit rows for approval (Nelson, 2026-12-21).
-- The import page now imports only the rows the user ticks, and lets them choose
-- Save as draft, Submit for approval, or (Admin) Approve now. The new three-argument
-- functions add p_submit; the old two-argument ones stay and call them, so nothing
-- is dropped.

create function public.import_materials(p_rows jsonb, p_approve boolean, p_submit boolean) returns integer
language plpgsql set search_path = '' as $$
declare
  r jsonb;
  v_material_id uuid;
  v_pack_id uuid;
  v_count integer := 0;
begin
  perform private.require_admin_or_manager();
  if p_approve then
    perform private.require_admin();
  end if;
  for r in select * from jsonb_array_elements(p_rows) loop
    v_material_id := gen_random_uuid();
    v_pack_id := gen_random_uuid();
    insert into public.materials
      (id, name, brand, no_brand, specification, material_type_id, description, abv, bx,
       espresso_calibration, filter_calibration, origin, variety, process)
    values (
      v_material_id, btrim(r ->> 'name'),
      case when (r ->> 'no_brand')::boolean then null else btrim(r ->> 'brand') end,
      (r ->> 'no_brand')::boolean,
      nullif(btrim(coalesce(r ->> 'specification', '')), ''),
      (r ->> 'material_type_id')::uuid,
      nullif(btrim(coalesce(r ->> 'description', '')), ''),
      (r ->> 'abv')::numeric, (r ->> 'bx')::numeric,
      coalesce((r ->> 'espresso_calibration')::boolean, false),
      coalesce((r ->> 'filter_calibration')::boolean, false),
      nullif(btrim(coalesce(r ->> 'origin', '')), ''),
      nullif(btrim(coalesce(r ->> 'variety', '')), ''),
      nullif(btrim(coalesce(r ->> 'process', '')), ''));
    insert into public.material_packs (id, material_id, pack_quantity, unit, description)
    values (v_pack_id, v_material_id, (r ->> 'pack_quantity')::numeric, (r ->> 'unit')::public.measure_unit,
            nullif(btrim(coalesce(r ->> 'pack_description', '')), ''));
    update public.materials set cost_pack_id = v_pack_id where id = v_material_id;
    if r ->> 'price' is not null then
      insert into public.material_price_versions (pack_id, price, free_reason)
      values (v_pack_id, (r ->> 'price')::numeric, nullif(btrim(coalesce(r ->> 'free_reason', '')), ''));
    end if;
    if p_approve or p_submit then
      perform public.submit_material(v_material_id);
    end if;
    if p_approve then
      perform public.approve_material(v_material_id);
    end if;
    v_count := v_count + 1;
  end loop;
  return v_count;
end;
$$;

create or replace function public.import_materials(p_rows jsonb, p_approve boolean default false) returns integer
language sql set search_path = '' as $$
  select public.import_materials(p_rows, p_approve, false);
$$;

create function public.import_packaging_items(p_rows jsonb, p_approve boolean, p_submit boolean) returns integer
language plpgsql set search_path = '' as $$
declare
  r jsonb;
  v_item_id uuid;
  v_count integer := 0;
begin
  perform private.require_admin_or_manager();
  if p_approve then
    perform private.require_admin();
  end if;
  for r in select * from jsonb_array_elements(p_rows) loop
    v_item_id := gen_random_uuid();
    insert into public.packaging_items (id, name, brand, description)
    values (v_item_id, btrim(r ->> 'name'),
            nullif(btrim(coalesce(r ->> 'brand', '')), ''),
            nullif(btrim(coalesce(r ->> 'description', '')), ''));
    if r ->> 'price' is not null then
      insert into public.packaging_prices (packaging_item_id, price_per_piece, free_reason)
      values (v_item_id, (r ->> 'price')::numeric, nullif(btrim(coalesce(r ->> 'free_reason', '')), ''));
    end if;
    if p_approve or p_submit then
      perform public.submit_packaging_item(v_item_id);
    end if;
    if p_approve then
      perform public.approve_packaging_item(v_item_id);
    end if;
    v_count := v_count + 1;
  end loop;
  return v_count;
end;
$$;

create or replace function public.import_packaging_items(p_rows jsonb, p_approve boolean default false) returns integer
language sql set search_path = '' as $$
  select public.import_packaging_items(p_rows, p_approve, false);
$$;

revoke execute on function
  public.import_materials(jsonb, boolean, boolean),
  public.import_packaging_items(jsonb, boolean, boolean)
from public, anon;
grant execute on function
  public.import_materials(jsonb, boolean, boolean),
  public.import_packaging_items(jsonb, boolean, boolean)
to authenticated;
