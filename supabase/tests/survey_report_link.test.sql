-- Custom survey report link: those who run the survey make it; anyone with it reads the
-- report without signing in; hidden answers and who answered stay out. Rolls back.

begin;

alter table auth.users disable trigger on_auth_user_created;
insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-00000000000b', 'manager@test.local'),
  ('00000000-0000-0000-0000-00000000000d', 'other@test.local');
insert into public.profiles (id, email, full_name, role) values
  ('00000000-0000-0000-0000-00000000000b', 'manager@test.local', 'MANAGER', 'MANAGER'),
  ('00000000-0000-0000-0000-00000000000d', 'other@test.local', 'OTHER MANAGER', 'MANAGER');
insert into public.user_outlets (user_id, outlet_id)
  select '00000000-0000-0000-0000-00000000000b', id from public.outlets where code = 'JB-BROOOS';
insert into public.user_outlets (user_id, outlet_id)
  select '00000000-0000-0000-0000-00000000000d', id from public.outlets where code = 'JB-YOUBAR';

grant select on all tables in schema public to anon, authenticated;
set local role authenticated;

select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000000b', true);
insert into public.surveys (id, subject_type, title, outlet_ids, audience, drinks)
values ('61000000-0000-0000-0000-000000000001', 'FILTER', 'Christmas drinks',
        array[(select id from public.outlets where code = 'JB-BROOOS')], 'PUBLIC', array['FILTER']);
reset role;
insert into public.survey_responses (survey_id, drink, device_id, scores, comment, hidden, created_at)
values
  ('61000000-0000-0000-0000-000000000001', 'FILTER', 'test-device-0000001',
   '{"aroma":3,"flavor":3,"aftertaste":3,"acidity":3,"body":3,"balance":3,"overall":3}', 'Nice', false, now() - interval '2 minutes'),
  ('61000000-0000-0000-0000-000000000001', 'FILTER', 'test-device-0000002',
   '{"aroma":1,"flavor":1,"aftertaste":1,"acidity":1,"body":1,"balance":1,"overall":1}', 'Spam', true, now() - interval '1 minute'),
  ('61000000-0000-0000-0000-000000000001', 'FILTER', 'test-device-0000003',
   '{"aroma":5,"flavor":5,"aftertaste":5,"acidity":5,"body":5,"balance":5,"overall":5}', null, false, now());
create temp table t_token (v text);
grant all on t_token to anon, authenticated;
set local role authenticated;

-- A Manager of another outlet cannot make the link.
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000000d', true);
do $$
begin
  perform public.share_survey_report('61000000-0000-0000-0000-000000000001');
  raise exception 'other manager should fail';
exception when insufficient_privilege then null;
end;
$$;

-- The creator makes it; asking again gives the same link.
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000000b', true);
do $$
declare
  v_token text := public.share_survey_report('61000000-0000-0000-0000-000000000001');
begin
  assert char_length(v_token) = 32, 'link code made';
  assert public.share_survey_report('61000000-0000-0000-0000-000000000001') = v_token, 'same link';
  insert into t_token values (v_token);
end;
$$;

-- Anyone with the link reads the report: shown answers only, numbered, no device or person.
set local role anon;
select set_config('request.jwt.claim.sub', '', true);
do $$
declare
  v_report jsonb := public.get_survey_report((select v from t_token));
begin
  assert v_report ->> 'title' = 'Christmas drinks', 'title';
  assert jsonb_array_length(v_report -> 'responses') = 2, 'hidden answer left out';
  assert (v_report -> 'responses' -> 0 ->> 'no') = '1', 'first answer #1';
  assert (v_report -> 'responses' -> 1 ->> 'no') = '3', 'numbers match the results page';
  assert not (v_report -> 'responses' -> 0 ? 'device_id'), 'no device';
  assert not (v_report -> 'responses' -> 0 ? 'respondent_id'), 'no person';
  assert public.get_survey_report('0000000000000000000000000000000000') is null, 'wrong link';
  assert public.get_survey_report(null) is null, 'no link';
end;
$$;

rollback;
