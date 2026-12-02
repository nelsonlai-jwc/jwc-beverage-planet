-- Baristas who work at several outlets: a Barista may now belong to one or more
-- outlets (was exactly one). Same bodies as before; only the Barista count check
-- changes. Menu and recipe visibility already follow user_outlets membership.

create or replace function private.check_user_outlets(p_user_id uuid) returns void
language plpgsql set search_path = '' as $$
declare
  v_role public.user_role;
  v_super boolean;
  v_count integer;
begin
  select role, is_super_admin into v_role, v_super from public.profiles where id = p_user_id;
  if v_role is null then
    return;
  end if;
  select count(*) into v_count from public.user_outlets where user_id = p_user_id;
  if v_role = 'BARISTA' and v_count < 1 then
    raise exception 'A Barista must belong to at least one outlet' using errcode = '23514';
  elsif v_role = 'MANAGER' and v_count < 1 then
    raise exception 'A Manager must manage at least one outlet' using errcode = '23514';
  elsif v_role = 'ADMIN' and v_super and v_count > 0 then
    raise exception 'The Super Admin is global; do not assign outlets' using errcode = '23514';
  elsif v_role = 'ADMIN' and not v_super and v_count < 1 then
    raise exception 'An Admin must manage at least one outlet' using errcode = '23514';
  end if;
end;
$$;

create or replace function public.create_invitation(p_email text, p_role public.user_role, p_outlet_ids uuid[])
returns table (invitation_id uuid, token text, expires_at timestamptz)
language plpgsql security definer set search_path = '' as $$
declare
  v_email text := lower(btrim(p_email));
  v_outlets uuid[] := coalesce(p_outlet_ids, '{}');
  v_token text := encode(extensions.gen_random_bytes(32), 'hex');
  v_id uuid;
  v_expires timestamptz;
begin
  if not (private.is_admin() or private.is_outlet_admin()) then
    raise exception 'Only an Admin can invite users' using errcode = '42501';
  end if;
  if exists (select 1 from public.profiles where email_normalized = v_email) then
    raise exception 'This email already has an account; edit the user instead'
      using errcode = '23505';
  end if;
  if p_role = 'BARISTA' and cardinality(v_outlets) < 1 then
    raise exception 'A Barista must belong to at least one outlet' using errcode = '23514';
  elsif p_role in ('MANAGER', 'ADMIN') and cardinality(v_outlets) < 1 then
    raise exception 'A Manager or Admin must have at least one outlet' using errcode = '23514';
  end if;
  if (select count(*) from public.outlets where id = any (v_outlets) and is_active)
     <> cardinality(v_outlets) then
    raise exception 'Unknown or inactive outlet' using errcode = '23503';
  end if;
  if not private.is_admin() then
    if not private.outlets_within_mine(v_outlets) then
      raise exception 'NOT_ALLOWED' using errcode = '42501';
    end if;
    -- Re-sending replaces the previous link, so it must be one this Admin may manage.
    if exists (select 1 from public.invitations i
                where i.email_normalized = v_email and i.status = 'PENDING'
                  and not private.invitation_in_scope(i.id)) then
      raise exception 'NOT_ALLOWED' using errcode = '42501';
    end if;
  end if;

  update public.invitations
     set status = 'REVOKED', revoked_at = now()
   where email_normalized = v_email and status = 'PENDING';

  insert into public.invitations (email, role, token_hash, invited_by)
  values (v_email, p_role, private.hash_token(v_token), auth.uid())
  returning id, invitations.expires_at into v_id, v_expires;

  insert into public.invitation_outlets (invitation_id, outlet_id)
  select v_id, unnest(v_outlets);

  return query select v_id, v_token, v_expires;
end;
$$;

create or replace function public.admin_update_user(
  p_user_id uuid,
  p_role public.user_role,
  p_status public.user_status,
  p_outlet_ids uuid[],
  p_expected_revision integer,
  p_full_name text default null
) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_outlets uuid[] := coalesce(p_outlet_ids, '{}');
  v_name text := upper(btrim(regexp_replace(p_full_name, '\s+', ' ', 'g')));
begin
  if coalesce((select is_super_admin from public.profiles where id = p_user_id), false) then
    raise exception 'SUPER_ADMIN_PROTECTED' using errcode = '42501';
  end if;
  if not private.in_admin_scope(p_user_id) then
    raise exception 'Only an Admin can change user records' using errcode = '42501';
  end if;
  if p_full_name is not null
     and (char_length(v_name) not between 1 and 100 or v_name !~ '^[[:alpha:] ''/@-]+$') then
    raise exception 'NAME_INVALID' using errcode = '23514';
  end if;
  if p_status not in ('ACTIVE', 'SUSPENDED', 'DEACTIVATED') then
    raise exception 'Status must be ACTIVE, SUSPENDED or DEACTIVATED' using errcode = '23514';
  end if;
  if p_role = 'BARISTA' and cardinality(v_outlets) < 1 then
    raise exception 'A Barista must belong to at least one outlet' using errcode = '23514';
  elsif p_role in ('MANAGER', 'ADMIN') and cardinality(v_outlets) < 1 then
    raise exception 'A Manager or Admin must have at least one outlet' using errcode = '23514';
  end if;
  if (select count(*) from public.outlets where id = any (v_outlets) and is_active)
     <> cardinality(v_outlets) then
    raise exception 'Unknown or inactive outlet' using errcode = '23503';
  end if;
  if not private.is_admin() and not private.outlets_within_mine(v_outlets) then
    raise exception 'NOT_ALLOWED' using errcode = '42501';
  end if;

  update public.profiles
     set role = p_role, status = p_status, full_name = coalesce(v_name, full_name)
   where id = p_user_id and revision = p_expected_revision;
  if not found then
    raise exception 'REVISION_CONFLICT' using errcode = '40001';
  end if;

  delete from public.user_outlets
   where user_id = p_user_id and not (outlet_id = any (v_outlets));
  insert into public.user_outlets (user_id, outlet_id)
  select p_user_id, o from unnest(v_outlets) as o
  on conflict do nothing;
end;
$$;
