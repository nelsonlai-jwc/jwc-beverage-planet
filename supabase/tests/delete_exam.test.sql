-- delete_exam: any state; creator, Super Admin and outlet Admins of the exam's outlet
-- may delete (drafts also by the outlet's Managers); questions, invitees, attempts and
-- answers go too. Runs in one transaction and rolls back.

begin;

alter table auth.users disable trigger on_auth_user_created;
insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-00000000000a', 'super@test.local'),
  ('00000000-0000-0000-0000-00000000000b', 'manager@test.local'),
  ('00000000-0000-0000-0000-00000000000c', 'outletadmin@test.local'),
  ('00000000-0000-0000-0000-00000000000d', 'otheradmin@test.local'),
  ('00000000-0000-0000-0000-00000000000e', 'manager2@test.local'),
  ('00000000-0000-0000-0000-00000000000f', 'barista@test.local');
insert into public.profiles (id, email, full_name, role) values
  ('00000000-0000-0000-0000-00000000000a', 'super@test.local', 'SUPER', 'ADMIN'),
  ('00000000-0000-0000-0000-00000000000b', 'manager@test.local', 'MANAGER', 'MANAGER'),
  ('00000000-0000-0000-0000-00000000000c', 'outletadmin@test.local', 'OUTLET ADMIN', 'ADMIN'),
  ('00000000-0000-0000-0000-00000000000d', 'otheradmin@test.local', 'OTHER ADMIN', 'ADMIN'),
  ('00000000-0000-0000-0000-00000000000e', 'manager2@test.local', 'SECOND MANAGER', 'MANAGER'),
  ('00000000-0000-0000-0000-00000000000f', 'barista@test.local', 'BARISTA', 'BARISTA');
update public.profiles set is_super_admin = true where id = '00000000-0000-0000-0000-00000000000a';
insert into public.user_outlets (user_id, outlet_id)
  select u, id from public.outlets,
    (values ('00000000-0000-0000-0000-00000000000b'::uuid), ('00000000-0000-0000-0000-00000000000c'::uuid),
            ('00000000-0000-0000-0000-00000000000e'::uuid), ('00000000-0000-0000-0000-00000000000f'::uuid)) as v(u)
   where code = 'JB-BROOOS';
insert into public.user_outlets (user_id, outlet_id)
  select '00000000-0000-0000-0000-00000000000d', id from public.outlets where code = 'JB-YOUBAR';

-- Four exams made by the Manager (set up without the exam rules): 1-3 closed with an
-- attempt and an answer, 4 a draft.
set local session_replication_role = replica;
insert into public.recipes (id, outlet_id, created_by)
  select '00000000-0000-0000-0000-0000000000e1', id, '00000000-0000-0000-0000-00000000000b'
    from public.outlets where code = 'JB-BROOOS';
insert into public.menus (id, outlet_id, name, status, created_by)
  select '00000000-0000-0000-0000-0000000000f1', id, '202612', 'PUBLISHED', '00000000-0000-0000-0000-00000000000b'
    from public.outlets where code = 'JB-BROOOS';
insert into public.exams (id, outlet_id, menu_id, title, recipe_ids, question_count, question_types,
                          time_limit_minutes, open_days, status, published_at, closes_at, closed_at, created_by)
  select ('70000000-0000-0000-0000-00000000000' || i)::uuid, o.id, '00000000-0000-0000-0000-0000000000f1',
         'E' || i, array['00000000-0000-0000-0000-0000000000e1'::uuid], 1, array['TRUE_FALSE'], 10, 1,
         case when i = 4 then 'DRAFT' else 'PUBLISHED' end,
         case when i = 4 then null else now() - interval '2 days' end,
         case when i = 4 then null else now() - interval '1 day' end,
         case when i = 4 then null else now() - interval '1 day' end,
         '00000000-0000-0000-0000-00000000000b'
    from public.outlets o, generate_series(1, 4) i where o.code = 'JB-BROOOS';
insert into public.exam_questions (id, exam_id, position, kind, qtype, stem, options, correct)
  select ('71000000-0000-0000-0000-00000000000' || i)::uuid, ('70000000-0000-0000-0000-00000000000' || i)::uuid,
         1, 'SINGLE', 'TRUE_FALSE', '{"en": "x", "zh": "x", "ms": "x"}',
         '[{"id": "1", "text": {"en": "x", "zh": "x", "ms": "x"}, "fixed": true},
           {"id": "2", "text": {"en": "x", "zh": "x", "ms": "x"}, "fixed": true}]', array['1']
    from generate_series(1, 4) i;
insert into public.exam_invitees (exam_id, user_id)
  select ('70000000-0000-0000-0000-00000000000' || i)::uuid, '00000000-0000-0000-0000-00000000000f'
    from generate_series(1, 4) i;
insert into public.exam_attempts (id, exam_id, user_id, attempt_no, deadline_at, submitted_at, question_order, option_order)
  select ('72000000-0000-0000-0000-00000000000' || i)::uuid, ('70000000-0000-0000-0000-00000000000' || i)::uuid,
         '00000000-0000-0000-0000-00000000000f', 1, now(), now(),
         array[('71000000-0000-0000-0000-00000000000' || i)::uuid], '{}'
    from generate_series(1, 3) i;
insert into public.exam_answers (attempt_id, question_id, selected)
  select ('72000000-0000-0000-0000-00000000000' || i)::uuid, ('71000000-0000-0000-0000-00000000000' || i)::uuid, array['1']
    from generate_series(1, 3) i;
set local session_replication_role = origin;

grant select on all tables in schema public to anon, authenticated;
set local role authenticated;

-- Another Manager of the outlet cannot delete a published exam ...
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000000e', true);
do $$
begin
  perform public.delete_exam('70000000-0000-0000-0000-000000000001');
  raise exception 'other manager should fail';
exception when insufficient_privilege then null;
end;
$$;
-- ... nor an Admin of another outlet, nor a barista.
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000000d', true);
do $$
begin
  perform public.delete_exam('70000000-0000-0000-0000-000000000001');
  raise exception 'other outlet admin should fail';
exception when insufficient_privilege then null;
end;
$$;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000000f', true);
do $$
begin
  perform public.delete_exam('70000000-0000-0000-0000-000000000001');
  raise exception 'barista should fail';
exception when insufficient_privilege then null;
end;
$$;

-- The outlet's other Manager can still delete a draft.
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000000e', true);
select public.delete_exam('70000000-0000-0000-0000-000000000004');

-- Creator, outlet Admin and Super Admin delete closed exams with answers.
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000000b', true);
select public.delete_exam('70000000-0000-0000-0000-000000000001');
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000000c', true);
select public.delete_exam('70000000-0000-0000-0000-000000000002');
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000000a', true);
select public.delete_exam('70000000-0000-0000-0000-000000000003');

-- A missing exam says so.
do $$
begin
  perform public.delete_exam('70000000-0000-0000-0000-000000000009');
  raise exception 'missing exam should fail';
exception when no_data_found then null;
end;
$$;

reset role;
do $$
begin
  assert not exists (select 1 from public.exams where id::text like '70000000-%'), 'exams deleted';
  assert not exists (select 1 from public.exam_questions where id::text like '71000000-%'), 'questions deleted';
  assert not exists (select 1 from public.exam_attempts where id::text like '72000000-%'), 'attempts deleted';
  assert not exists (select 1 from public.exam_answers where attempt_id::text like '72000000-%'), 'answers deleted';
  assert not exists (select 1 from public.exam_invitees where exam_id::text like '70000000-%'), 'invitees deleted';
end;
$$;

rollback;
