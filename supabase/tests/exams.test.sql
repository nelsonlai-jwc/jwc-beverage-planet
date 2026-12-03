-- Staff exams: create, questions, publish, sit, score, results.
-- Runs in one transaction and rolls back. Run with psql -v ON_ERROR_STOP=1.

begin;

alter table auth.users disable trigger on_auth_user_created;
insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-00000000000a', 'admin@test.local'),
  ('00000000-0000-0000-0000-00000000000b', 'manager@test.local'),
  ('00000000-0000-0000-0000-00000000000c', 'barista@test.local'),
  ('00000000-0000-0000-0000-00000000000d', 'other@test.local');
insert into public.profiles (id, email, full_name, role) values
  ('00000000-0000-0000-0000-00000000000a', 'admin@test.local', 'TEST ADMIN', 'ADMIN'),
  ('00000000-0000-0000-0000-00000000000b', 'manager@test.local', 'TEST MANAGER', 'MANAGER'),
  ('00000000-0000-0000-0000-00000000000c', 'barista@test.local', 'TEST BARISTA', 'BARISTA'),
  ('00000000-0000-0000-0000-00000000000d', 'other@test.local', 'OTHER BARISTA', 'BARISTA');
update public.profiles set is_super_admin = true where role = 'ADMIN';
insert into public.user_outlets (user_id, outlet_id)
  select u, id from public.outlets,
    (values ('00000000-0000-0000-0000-00000000000b'::uuid), ('00000000-0000-0000-0000-00000000000c'::uuid)) as v(u)
   where code = 'JB-BROOOS';
insert into public.user_outlets (user_id, outlet_id)
  select '00000000-0000-0000-0000-00000000000d', id from public.outlets where code = 'JB-YOUBAR';

-- A published menu with two drinks (set up without the menu rules).
set local session_replication_role = replica;
insert into public.recipes (id, outlet_id, created_by)
  select r, id, '00000000-0000-0000-0000-00000000000b' from public.outlets,
    (values ('00000000-0000-0000-0000-0000000000e1'::uuid), ('00000000-0000-0000-0000-0000000000e2'::uuid)) as v(r)
   where code = 'JB-BROOOS';
insert into public.menus (id, outlet_id, name, status, created_by)
  select '00000000-0000-0000-0000-0000000000f1', id, '202612', 'PUBLISHED', '00000000-0000-0000-0000-00000000000b'
    from public.outlets where code = 'JB-BROOOS';
insert into public.menu_items (menu_id, recipe_id, price, sort_order) values
  ('00000000-0000-0000-0000-0000000000f1', '00000000-0000-0000-0000-0000000000e1', 14, 1),
  ('00000000-0000-0000-0000-0000000000f1', '00000000-0000-0000-0000-0000000000e2', 16, 2);
set local session_replication_role = origin;

create temp table t_ids (k text primary key, v text);
grant all on t_ids to anon, authenticated;
set local role authenticated;

-- Barista cannot make an exam.
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000000c', true);
do $$
begin
  insert into public.exams (outlet_id, menu_id, title, recipe_ids, question_count, question_types, time_limit_minutes, open_days)
  select id, '00000000-0000-0000-0000-0000000000f1', 'X', array['00000000-0000-0000-0000-0000000000e1'::uuid],
         2, array['TRUE_FALSE'], 10, 1 from public.outlets where code = 'JB-BROOOS';
  raise exception 'barista should not make an exam';
exception when insufficient_privilege then
  null;
end;
$$;

-- Manager makes an exam with two questions and invites the barista.
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000000b', true);
do $$
declare
  v_outlet uuid := (select id from public.outlets where code = 'JB-BROOOS');
  v_exam uuid;
  t jsonb := '{"en": "x", "zh": "x", "ms": "x"}';
begin
  -- A drink not on the menu is refused.
  begin
    insert into public.exams (outlet_id, menu_id, title, recipe_ids, question_count, question_types, time_limit_minutes, open_days)
    values (v_outlet, '00000000-0000-0000-0000-0000000000f1', 'X', array[gen_random_uuid()], 2, array['TRUE_FALSE'], 10, 1);
    raise exception 'drink not on menu should fail';
  exception when check_violation then
    null;
  end;
  insert into public.exams (outlet_id, menu_id, title, recipe_ids, question_count, question_types, time_limit_minutes, open_days, status)
  values (v_outlet, '00000000-0000-0000-0000-0000000000f1', 'Menu test',
          array['00000000-0000-0000-0000-0000000000e1', '00000000-0000-0000-0000-0000000000e2']::uuid[],
          2, array['TRUE_FALSE', 'SIMILAR'], 10, 3, 'PUBLISHED')
  returning id into v_exam;
  assert (select status from public.exams where id = v_exam) = 'DRAFT', 'new exam is a draft';
  insert into t_ids values ('exam', v_exam);

  -- A single-choice question with two correct options is refused.
  begin
    insert into public.exam_questions (exam_id, position, kind, qtype, stem, options, correct)
    values (v_exam, 1, 'SINGLE', 'TRUE_FALSE', t,
            jsonb_build_array(jsonb_build_object('id', '1', 'text', t), jsonb_build_object('id', '2', 'text', t)),
            array['1', '2']);
    raise exception 'two correct on single should fail';
  exception when check_violation then
    null;
  end;
  -- A text missing a language is refused.
  begin
    insert into public.exam_questions (exam_id, position, kind, qtype, stem, options, correct)
    values (v_exam, 1, 'SINGLE', 'TRUE_FALSE', '{"en": "x"}',
            jsonb_build_array(jsonb_build_object('id', '1', 'text', t), jsonb_build_object('id', '2', 'text', t)),
            array['1']);
    raise exception 'missing language should fail';
  exception when check_violation then
    null;
  end;
  insert into public.exam_questions (exam_id, position, kind, qtype, stem, options, correct, points)
  values (v_exam, 1, 'SINGLE', 'TRUE_FALSE', t,
          jsonb_build_array(jsonb_build_object('id', '1', 'text', t, 'fixed', true),
                            jsonb_build_object('id', '2', 'text', t, 'fixed', true)),
          array['1'], 1),
         (v_exam, 2, 'MULTI', 'SIMILAR', t,
          jsonb_build_array(jsonb_build_object('id', '1', 'text', t), jsonb_build_object('id', '2', 'text', t),
                            jsonb_build_object('id', '3', 'text', t), jsonb_build_object('id', '4', 'text', t)),
          array['1', '3'], 2);
  -- A photo question still to be edited blocks publishing.
  insert into public.exam_questions (exam_id, position, kind, qtype, stem, options, correct, needs_photo_edit, image_path, edit_prompt)
  values (v_exam, 3, 'SINGLE', 'PHOTO_EDIT', t,
          jsonb_build_array(jsonb_build_object('id', '1', 'text', t), jsonb_build_object('id', '2', 'text', t)),
          array['2'], true, v_exam || '/original.jpg', 'Make it paler');
  -- No invitees yet.
  begin
    perform public.publish_exam(v_exam);
    raise exception 'publish without invitees should fail';
  exception when check_violation then
    null;
  end;
  insert into public.exam_invitees (exam_id, user_id) values (v_exam, '00000000-0000-0000-0000-00000000000c');
  -- Staff of another outlet cannot be invited.
  begin
    insert into public.exam_invitees (exam_id, user_id) values (v_exam, '00000000-0000-0000-0000-00000000000d');
    raise exception 'other outlet invitee should fail';
  exception when check_violation then
    null;
  end;
  begin
    perform public.publish_exam(v_exam);
    raise exception 'publish with photo to edit should fail';
  exception when check_violation then
    null;
  end;
  delete from public.exam_questions where exam_id = v_exam and position = 3;
  perform public.publish_exam(v_exam);
  assert (select status from public.exams where id = v_exam) = 'PUBLISHED', 'published';
  assert (select closes_at > now() + interval '71 hours' from public.exams where id = v_exam), 'open 3 days';
end;
$$;

-- The barista sees the exam but not the questions, sits it, and scores.
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000000c', true);
do $$
declare
  v_exam uuid := (select v::uuid from t_ids where k = 'exam');
  v_attempt uuid;
  v_sheet jsonb;
  v_q1 uuid;
  v_q2 uuid;
  v_result jsonb;
begin
  assert (select count(*) from public.exams where id = v_exam) = 1, 'barista sees the exam';
  assert (select count(*) from public.exam_questions where exam_id = v_exam) = 0, 'barista cannot read questions';
  assert jsonb_array_length(public.my_exams()) = 1, 'listed in my exams';

  v_attempt := public.start_exam(v_exam);
  assert public.start_exam(v_exam) = v_attempt, 'start again continues the same attempt';
  v_sheet := public.get_exam_attempt(v_attempt);
  assert jsonb_array_length(v_sheet -> 'questions') = 2, 'two questions';
  assert not (v_sheet::text like '%correct%'), 'no answers sent';
  select (q ->> 'id')::uuid into v_q1 from jsonb_array_elements(v_sheet -> 'questions') q where q ->> 'kind' = 'SINGLE';
  select (q ->> 'id')::uuid into v_q2 from jsonb_array_elements(v_sheet -> 'questions') q where q ->> 'kind' = 'MULTI';
  -- True / False keep their order.
  assert (select jsonb_agg(o ->> 'id') from jsonb_array_elements(v_sheet -> 'questions') q,
            jsonb_array_elements(q -> 'options') o where (q ->> 'id')::uuid = v_q1) = '["1", "2"]', 'fixed order';

  begin
    perform public.save_exam_answer(v_attempt, v_q1, array['1', '2']);
    raise exception 'two answers on single should fail';
  exception when check_violation then
    null;
  end;
  perform public.save_exam_answer(v_attempt, v_q1, array['1']);
  perform public.save_exam_answer(v_attempt, v_q2, array['1']);
  perform public.note_exam_tab_switch(v_attempt);
  -- Partly right multi scores nothing.
  v_result := public.submit_exam_attempt(v_attempt);
  assert (v_result ->> 'score')::numeric = 1 and (v_result ->> 'max_score')::numeric = 3, v_result::text;
  assert not (v_result ->> 'passed')::boolean, 'not passed';
  begin
    perform public.save_exam_answer(v_attempt, v_q1, array['2']);
    raise exception 'answer after hand-in should fail';
  exception when object_not_in_prerequisite_state then
    null;
  end;
  -- One attempt only.
  begin
    perform public.start_exam(v_exam);
    raise exception 'second attempt should fail';
  exception when program_limit_exceeded then
    null;
  end;
  -- Answers stay hidden while the exam is open.
  assert public.my_exam_result(v_exam) -> 'sheet' = 'null'::jsonb, 'no answers while open';
  insert into t_ids values ('attempt', v_attempt);
end;
$$;

-- The manager sees results, gives a retake; the barista scores full marks.
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000000b', true);
do $$
declare
  v_exam uuid := (select v::uuid from t_ids where k = 'exam');
  v_results jsonb;
begin
  v_results := public.exam_results(v_exam);
  assert (v_results -> 'people' -> 0 ->> 'score')::numeric = 1, v_results::text;
  assert (v_results -> 'people' -> 0 ->> 'tab_switches')::integer = 1, 'tab switch counted';
  assert jsonb_array_length(v_results -> 'questions') = 2, 'question stats';
  assert public.exam_attempt_detail((select v::uuid from t_ids where k = 'attempt')) -> 'sheet' is not null, 'sheet';
  -- Questions are locked once started.
  begin
    update public.exam_questions set points = 5 where exam_id = v_exam;
    raise exception 'editing started exam should fail';
  exception when object_not_in_prerequisite_state then
    null;
  end;
  perform public.grant_exam_retake(v_exam, '00000000-0000-0000-0000-00000000000c');
end;
$$;

select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000000c', true);
do $$
declare
  v_exam uuid := (select v::uuid from t_ids where k = 'exam');
  v_attempt uuid;
  q jsonb;
begin
  v_attempt := public.start_exam(v_exam);
  assert (select attempt_no from public.exam_attempts where id = v_attempt) = 2, 'second attempt';
  for q in select jsonb_array_elements(public.get_exam_attempt(v_attempt) -> 'questions') loop
    perform public.save_exam_answer(v_attempt, (q ->> 'id')::uuid,
      case when q ->> 'kind' = 'SINGLE' then array['1'] else array['1', '3'] end);
  end loop;
  assert (public.submit_exam_attempt(v_attempt) ->> 'passed')::boolean, 'passed';
  assert ((public.my_exams() -> 0) ->> 'best_score')::numeric = 3, 'best score kept';
end;
$$;

-- Time runs out while away: counted as handed in; the closed exam shows answers.
reset role;
update public.exam_invitees set extra_attempts = 2;
set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000000c', true);
do $$
declare
  v_exam uuid := (select v::uuid from t_ids where k = 'exam');
begin
  insert into t_ids values ('attempt3', public.start_exam(v_exam));
end;
$$;
reset role;
update public.exam_attempts set deadline_at = now() - interval '1 minute', started_at = now() - interval '11 minutes'
 where id = (select v::uuid from t_ids where k = 'attempt3');
update public.exams set closes_at = now() - interval '1 second' where id = (select v::uuid from t_ids where k = 'exam');
set local role authenticated;
do $$
declare
  v_exam uuid := (select v::uuid from t_ids where k = 'exam');
  v_result jsonb;
begin
  v_result := public.my_exam_result(v_exam);
  assert (select auto_submitted from public.exam_attempts where id = (select v::uuid from t_ids where k = 'attempt3')),
    'auto submitted';
  assert jsonb_array_length(v_result -> 'sheet') = 2, 'answers shown after close';
  assert (v_result -> 'sheet' -> 0 -> 'correct') is not null, 'correct shown';
end;
$$;

rollback;
