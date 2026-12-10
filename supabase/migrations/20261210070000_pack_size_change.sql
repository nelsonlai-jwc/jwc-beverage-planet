-- Change the size and unit of an existing pack together with a new price (Nelson, 2026-12-10).
-- A price proposal may carry a new pack size and unit. They take effect on the pack
-- only when an Admin approves the price; returning it changes nothing. Every approved
-- price keeps the pack size and unit it was approved with, so "Undo approval" restores
-- the previous size and unit together with the previous price. Recipes are not
-- changed: a unit change on the costing pack shows Unit mismatch on recipe lines in
-- the old unit until they are edited (Nelson chose to allow it with a warning).

alter table public.material_price_versions
  add column pack_quantity numeric(18, 6) check (pack_quantity > 0),
  add column unit public.measure_unit,
  add constraint material_price_versions_pack_size_pair
    check ((pack_quantity is null) = (unit is null));

comment on column public.material_price_versions.pack_quantity is
  'Pack size this price is for. Set on proposals that may change the size, and stored on approval; null on prices entered with a new pack.';

-- Existing approved and replaced prices keep today''s pack size as their history.
update public.material_price_versions pv
   set pack_quantity = p.pack_quantity, unit = p.unit
  from public.material_packs p
 where p.id = pv.pack_id and pv.status in ('APPROVED', 'SUPERSEDED');

-- Approving a price replaces the pack's current price (the old one stays as history)
-- and applies the pack size and unit the proposal carries.
create or replace function private.approve_material_price_row(p_price_id uuid) returns void
language plpgsql set search_path = '' as $$
declare
  v_price public.material_price_versions;
  v_pack public.material_packs;
begin
  select * into v_price from public.material_price_versions where id = p_price_id;
  select * into v_pack from public.material_packs where id = v_price.pack_id for update;

  if v_price.pack_quantity is not null
     and (v_price.pack_quantity, v_price.unit) is distinct from (v_pack.pack_quantity, v_pack.unit) then
    if exists (select 1 from public.material_packs
                where material_id = v_pack.material_id and id <> v_pack.id and status <> 'ARCHIVED'
                  and pack_quantity = v_price.pack_quantity and unit = v_price.unit) then
      raise exception 'PACK_SIZE_EXISTS' using errcode = '22023';
    end if;
    update public.material_packs
       set pack_quantity = v_price.pack_quantity, unit = v_price.unit
     where id = v_pack.id;
  end if;

  update public.material_price_versions
     set status = 'SUPERSEDED'
   where pack_id = v_pack.id and status = 'APPROVED';
  update public.material_price_versions
     set status = 'APPROVED', approved_by = auth.uid(), approved_at = now(), effective_from = now(),
         pack_quantity = coalesce(v_price.pack_quantity, v_pack.pack_quantity),
         unit = coalesce(v_price.unit, v_pack.unit)
   where id = p_price_id;
end;
$$;

-- Undo approval: unchanged except that the earlier price's pack size and unit return too.
CREATE OR REPLACE FUNCTION public.undo_approval(p_entity_type text, p_entity_id uuid, p_reason text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v public.recipe_versions;
  r public.recipes;
  v_prev uuid;
  v_blocker text;
  v_pack uuid;
  v_status public.approval_status;
begin
  perform private.require_reason(p_reason);
  if p_entity_type = 'RECIPE_VERSION' then
    if not private.can_approve_recipe((select recipe_id from public.recipe_versions where id = p_entity_id)) then
      raise exception 'NOT_ALLOWED' using errcode = '42501';
    end if;
  elsif p_entity_type = 'MATERIAL_PRICE' then
    perform private.require_request_approver((select created_by from public.material_price_versions where id = p_entity_id));
  elsif p_entity_type = 'PACKAGING_PRICE' then
    perform private.require_request_approver((select created_by from public.packaging_prices where id = p_entity_id));
  elsif p_entity_type = 'MATERIAL' then
    perform private.require_request_approver((select created_by from public.materials where id = p_entity_id));
  else
    perform private.require_admin();
  end if;

  if p_entity_type = 'RECIPE_VERSION' then
    select * into v from public.recipe_versions where id = p_entity_id;
    if not found then
      raise exception 'NOT_FOUND' using errcode = '22023';
    end if;
    select * into r from public.recipes where id = v.recipe_id for update;
    select * into v from public.recipe_versions where id = p_entity_id for update;
    if v.status <> 'APPROVED' or r.current_approved_version_id is distinct from v.id then
      raise exception 'NOT_CURRENT_APPROVAL' using errcode = '22023';
    end if;
    if r.status <> 'ACTIVE' then
      raise exception 'RECIPE_ARCHIVED' using errcode = '22023';
    end if;
    if exists (select 1 from public.recipe_versions
                where recipe_id = r.id and status in ('DRAFT', 'PENDING', 'RETURNED')) then
      raise exception 'OPEN_VERSION_EXISTS' using errcode = '22023';
    end if;
    select id into v_prev from public.recipe_versions
     where recipe_id = r.id and status = 'SUPERSEDED'
     order by approved_at desc nulls last, version_no desc
     limit 1;
    if v_prev is null then
      v_blocker := private.recipe_archive_blocker(r.id);
      if v_blocker in ('ON_MENU', 'IN_USE') then
        raise exception '%', v_blocker using errcode = '22023';
      end if;
    end if;

    update public.recipe_versions
       set status = 'PENDING', approved_by = null, approved_at = null, updated_by = auth.uid()
     where id = v.id;
    if v_prev is not null then
      update public.recipe_versions set status = 'APPROVED' where id = v_prev;
    end if;
    update public.recipes set current_approved_version_id = v_prev where id = r.id;

    insert into public.approval_events (entity_type, entity_id, outlet_id, action, reason, actor_id)
    values ('RECIPE_VERSION', v.id, r.outlet_id, 'ROLLBACK', btrim(p_reason), auth.uid());

    insert into public.menu_publish_history (menu_id, outlet_id, event, snapshot, actor_id)
    select m.id, m.outlet_id, 'RECIPE_VERSION_UPDATE',
           jsonb_build_object('recipe_id', r.id, 'from_version_id', v.id, 'to_version_id', v_prev),
           auth.uid()
      from public.menus m
     where m.status = 'PUBLISHED'
       and exists (select 1 from public.menu_items mi where mi.menu_id = m.id and mi.recipe_id = r.id);

  elsif p_entity_type = 'MATERIAL_PRICE' then
    select status, pack_id into v_status, v_pack
      from public.material_price_versions where id = p_entity_id for update;
    if v_status is distinct from 'APPROVED' then
      raise exception 'NOT_CURRENT_APPROVAL' using errcode = '22023';
    end if;
    if exists (select 1 from public.material_price_versions
                where pack_id = v_pack and status in ('DRAFT', 'PENDING', 'RETURNED')) then
      raise exception 'OPEN_PRICE_EXISTS' using errcode = '22023';
    end if;
    select id into v_prev from public.material_price_versions
     where pack_id = v_pack and status = 'SUPERSEDED'
     order by effective_from desc, created_at desc
     limit 1;
    if v_prev is null then
      raise exception 'NO_PREVIOUS_PRICE' using errcode = '22023';
    end if;
    update public.material_price_versions
       set status = 'PENDING', approved_by = null, approved_at = null, effective_from = null
     where id = p_entity_id;
    update public.material_price_versions set status = 'APPROVED' where id = v_prev;
    -- The earlier price brings back the pack size and unit it was approved with.
    update public.material_packs p
       set pack_quantity = pv.pack_quantity, unit = pv.unit
      from public.material_price_versions pv
     where pv.id = v_prev and p.id = pv.pack_id and pv.pack_quantity is not null
       and (p.pack_quantity, p.unit) is distinct from (pv.pack_quantity, pv.unit);
    perform private.log_approval('MATERIAL_PRICE', p_entity_id, 'ROLLBACK', p_reason);

  elsif p_entity_type = 'PACKAGING_PRICE' then
    select status, packaging_item_id into v_status, v_pack
      from public.packaging_prices where id = p_entity_id for update;
    if v_status is distinct from 'APPROVED' then
      raise exception 'NOT_CURRENT_APPROVAL' using errcode = '22023';
    end if;
    if exists (select 1 from public.packaging_prices
                where packaging_item_id = v_pack and status in ('DRAFT', 'PENDING', 'RETURNED')) then
      raise exception 'OPEN_PRICE_EXISTS' using errcode = '22023';
    end if;
    select id into v_prev from public.packaging_prices
     where packaging_item_id = v_pack and status = 'SUPERSEDED'
     order by effective_from desc, created_at desc
     limit 1;
    if v_prev is null then
      raise exception 'NO_PREVIOUS_PRICE' using errcode = '22023';
    end if;
    update public.packaging_prices
       set status = 'PENDING', approved_by = null, approved_at = null, effective_from = null
     where id = p_entity_id;
    update public.packaging_prices set status = 'APPROVED' where id = v_prev;
    perform private.log_approval('PACKAGING_PRICE', p_entity_id, 'ROLLBACK', p_reason);

  elsif p_entity_type = 'MATERIAL' then
    select status into v_status from public.materials where id = p_entity_id for update;
    if v_status is distinct from 'APPROVED' then
      raise exception 'NOT_CURRENT_APPROVAL' using errcode = '22023';
    end if;
    if private.recipes_using(p_entity_id, null) > 0 then
      raise exception 'IN_USE' using errcode = '22023';
    end if;
    if exists (select 1 from public.material_price_versions pv
                 join public.material_packs p on p.id = pv.pack_id
                where p.material_id = p_entity_id and pv.status = 'SUPERSEDED') then
      raise exception 'LATER_CHANGES' using errcode = '22023';
    end if;
    if exists (select 1 from public.change_requests
                where entity_type = 'MATERIAL' and entity_id = p_entity_id and status = 'PENDING') then
      raise exception 'REQUEST_ALREADY_PENDING' using errcode = '22023';
    end if;
    update public.material_price_versions pv
       set status = 'PENDING', approved_by = null, approved_at = null, effective_from = null
      from public.material_packs p
     where p.id = pv.pack_id and p.material_id = p_entity_id and pv.status = 'APPROVED';
    update public.material_packs
       set status = 'PENDING', approved_by = null, approved_at = null
     where material_id = p_entity_id and status = 'APPROVED';
    update public.materials
       set status = 'PENDING', approved_by = null, approved_at = null, updated_by = auth.uid()
     where id = p_entity_id;
    perform private.log_approval('MATERIAL', p_entity_id, 'ROLLBACK', p_reason);

  else
    raise exception 'NOT_ALLOWED' using errcode = '42501';
  end if;
end;
$function$;

-- Submitting a proposal refuses a pack size that another pack of the material already has.
create or replace function public.submit_material_price(p_price_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_price public.material_price_versions;
begin
  perform private.require_admin_or_manager();
  select * into v_price from public.material_price_versions where id = p_price_id for update;
  if not found or v_price.status not in ('DRAFT', 'RETURNED') then
    raise exception 'NOT_SUBMITTABLE' using errcode = '22023';
  end if;
  if not exists (select 1 from public.material_packs where id = v_price.pack_id and status = 'APPROVED') then
    raise exception 'PACK_NOT_APPROVED' using errcode = '22023';
  end if;
  if exists (select 1 from public.material_price_versions
              where pack_id = v_price.pack_id and status = 'PENDING') then
    raise exception 'PRICE_ALREADY_PENDING' using errcode = '22023';
  end if;
  if v_price.pack_quantity is not null and exists (
    select 1 from public.material_packs o
      join public.material_packs p on p.id = v_price.pack_id
     where o.material_id = p.material_id and o.id <> p.id and o.status <> 'ARCHIVED'
       and o.pack_quantity = v_price.pack_quantity and o.unit = v_price.unit) then
    raise exception 'PACK_SIZE_EXISTS' using errcode = '22023';
  end if;

  update public.material_price_versions set status = 'PENDING' where id = p_price_id;
  perform private.log_approval('MATERIAL_PRICE', p_price_id, 'SUBMIT');
end;
$$;
