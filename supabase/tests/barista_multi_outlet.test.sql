-- A Barista may belong to one or more outlets (was exactly one), and sees the
-- published menus of all of them. Runs in one transaction and rolls back.

begin;

alter table auth.users disable trigger on_auth_user_created;
insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-0000000000a1', 'super@test.local'),
  ('00000000-0000-0000-0000-0000000000c1', 'barista@test.local');
insert into public.profiles (id, email, full_name, role) values
  ('00000000-0000-0000-0000-0000000000a1', 'super@test.local', 'SUPER ADMIN', 'ADMIN'),
  ('00000000-0000-0000-0000-0000000000c1', 'barista@test.local', 'TEST BARISTA', 'BARISTA');
update public.profiles set is_super_admin = true where id = '00000000-0000-0000-0000-0000000000a1';
-- Two outlets for one Barista now pass the shape check.
insert into public.user_outlets (user_id, outlet_id)
select '00000000-0000-0000-0000-0000000000c1'::uuid, id from public.outlets where code in ('JB-FACTORY30', 'KL-COFFEEMAMAK');
set constraints all immediate;

create temp table t_outlet as select code, id from public.outlets;
grant select on t_outlet to authenticated;

-- One published menu in each outlet.
insert into public.menus (name, outlet_id, status, published_at, published_by, created_by)
select 'MENU ' || code, id, 'PUBLISHED', now(),
       '00000000-0000-0000-0000-0000000000a1'::uuid, '00000000-0000-0000-0000-0000000000a1'::uuid
  from t_outlet where code in ('JB-FACTORY30', 'KL-COFFEEMAMAK');

set local role authenticated;

-- Super Admin -----------------------------------------------------------------------
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000a1', true);
do $$
declare
  jb uuid := (select id from t_outlet where code = 'JB-FACTORY30');
  kl uuid := (select id from t_outlet where code = 'KL-COFFEEMAMAK');
begin
  perform public.create_invitation('two@test.local', 'BARISTA', array[jb, kl]);
  assert (select count(*) from public.invitation_outlets io join public.invitations i on i.id = io.invitation_id
           where i.email_normalized = 'two@test.local') = 2, 'Barista invited to two outlets';
  begin
    perform public.create_invitation('none@test.local', 'BARISTA', '{}');
    raise exception 'a Barista invite without an outlet should fail';
  exception when check_violation then null;
  end;

  perform public.admin_update_user('00000000-0000-0000-0000-0000000000c1', 'BARISTA', 'ACTIVE', array[kl], 1);
  assert (select count(*) from public.user_outlets where user_id = '00000000-0000-0000-0000-0000000000c1') = 1,
    'edited down to one outlet';
  perform public.admin_update_user('00000000-0000-0000-0000-0000000000c1', 'BARISTA', 'ACTIVE', array[jb, kl], 2);
  assert (select count(*) from public.user_outlets where user_id = '00000000-0000-0000-0000-0000000000c1') = 2,
    'edited back to two outlets';
  begin
    perform public.admin_update_user('00000000-0000-0000-0000-0000000000c1', 'BARISTA', 'ACTIVE', '{}', 3);
    raise exception 'a Barista without an outlet should fail';
  exception when check_violation then null;
  end;
end;
$$;

-- Barista sees the published menus of both outlets ----------------------------------
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000c1', true);
do $$
begin
  assert (select count(*) from public.menus where name in ('MENU JB-FACTORY30', 'MENU KL-COFFEEMAMAK')) = 2,
    'Barista sees menus of both outlets';
end;
$$;

rollback;
