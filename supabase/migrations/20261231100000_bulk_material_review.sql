-- Raw Material > Pending approval: Approve or Return many requests in one call.
-- Each item goes through the same function as its card's own button (same permission and
-- checks), inside its own sub-transaction, so one failure never undoes or blocks the others.
-- p_items: [{"kind": "material" | "pack" | "price" | "packaging" | "packagingPrice" | "change",
--            "id": uuid, "reason": text (Return only)}]
-- Returns [{"kind", "id", "ok": bool, "error": text | null}] in the same order.
create or replace function public.bulk_review_material_requests(p_items jsonb, p_approve boolean)
returns jsonb
language plpgsql security invoker set search_path = '' as $$
declare
  v_item jsonb;
  v_kind text;
  v_id uuid;
  v_reason text;
  v_results jsonb := '[]'::jsonb;
begin
  if jsonb_typeof(p_items) is distinct from 'array' or jsonb_array_length(p_items) > 500 then
    raise exception 'TOO_MANY' using errcode = '22023';
  end if;

  for v_item in select value from jsonb_array_elements(p_items)
  loop
    v_kind := v_item ->> 'kind';
    v_reason := nullif(btrim(coalesce(v_item ->> 'reason', '')), '');
    begin
      v_id := (v_item ->> 'id')::uuid;
      if not p_approve and v_reason is null then
        raise exception 'REASON_REQUIRED' using errcode = '22023';
      end if;
      case v_kind
        when 'material' then
          if p_approve then perform public.approve_material(v_id);
          else perform public.return_material(v_id, v_reason); end if;
        when 'pack' then
          if p_approve then perform public.approve_material_pack(v_id);
          else perform public.return_material_pack(v_id, v_reason); end if;
        when 'price' then
          if p_approve then perform public.approve_material_price(v_id);
          else perform public.return_material_price(v_id, v_reason); end if;
        when 'packaging' then
          if p_approve then perform public.approve_packaging_item(v_id);
          else perform public.return_packaging_item(v_id, v_reason); end if;
        when 'packagingPrice' then
          if p_approve then perform public.approve_packaging_price(v_id);
          else perform public.return_packaging_price(v_id, v_reason); end if;
        when 'change' then
          perform public.review_change_request(v_id, p_approve, v_reason);
        else
          raise exception 'UNKNOWN_KIND' using errcode = '22023';
      end case;
      v_results := v_results || jsonb_build_object('kind', v_kind, 'id', v_item ->> 'id', 'ok', true, 'error', null);
    exception when others then
      v_results := v_results || jsonb_build_object(
        'kind', v_kind,
        'id', v_item ->> 'id',
        'ok', false,
        'error', case
          when sqlstate = '23505' then 'DUPLICATE'
          when sqlstate = '42501' and sqlerrm !~ '^[A-Z_]+$' then 'NOT_ALLOWED'
          else sqlerrm
        end
      );
    end;
  end loop;
  return v_results;
end;
$$;

revoke all on function public.bulk_review_material_requests(jsonb, boolean) from public, anon;
grant execute on function public.bulk_review_material_requests(jsonb, boolean) to authenticated;
