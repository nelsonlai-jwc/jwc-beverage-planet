-- Custom survey report link (Nelson, 2026-12-22): whoever runs a Custom survey shares a link
-- to a read-only report that opens without signing in. The link code is made on the first
-- share and stays the same; deleting the survey ends it. Additive: one new column, two RPCs.

alter table public.surveys add column report_token text unique
  check (report_token is null or char_length(report_token) >= 20);

-- Keep both link codes out of the audit log.
drop trigger audit_surveys on public.surveys;
create trigger audit_surveys after insert or update or delete on public.surveys
  for each row execute function private.audit_row('token', 'report_token');

-- Returns the report link code of a Custom survey, making it on the first call.
create function public.share_survey_report(p_survey_id uuid) returns text
language plpgsql security definer set search_path = '' as $$
declare
  v_survey public.surveys;
begin
  select * into v_survey from public.surveys where id = p_survey_id for update;
  if not found or not private.can_manage_survey(p_survey_id) then
    raise exception 'Survey not found' using errcode = '42501';
  end if;
  if v_survey.title is null then
    raise exception 'Only Custom surveys have a report link' using errcode = '23514';
  end if;
  if v_survey.report_token is null then
    update public.surveys set report_token = encode(extensions.gen_random_bytes(16), 'hex')
     where id = p_survey_id
     returning report_token into v_survey.report_token;
  end if;
  return v_survey.report_token;
end;
$$;

-- The report behind a link: survey info and its shown answers, numbered, without who answered.
create function public.get_survey_report(p_token text) returns jsonb
language sql stable security definer set search_path = '' as $$
  select private.survey_info(s) || jsonb_build_object(
    'responses', (
      select coalesce(jsonb_agg(jsonb_build_object(
               'no', x.no, 'drink', x.drink, 'scores', x.scores, 'flavor_tags', to_jsonb(x.flavor_tags),
               'milk_amount', x.milk_amount, 'comment', x.comment, 'created_at', x.created_at)
             order by x.no), '[]'::jsonb)
        from (select r.*, row_number() over (order by r.created_at, r.id) no
                from public.survey_responses r where r.survey_id = s.id) x
       where not x.hidden))
    from public.surveys s
   where p_token is not null and s.report_token = p_token and s.title is not null;
$$;

revoke execute on function public.share_survey_report(uuid) from public;
revoke execute on function public.get_survey_report(text) from public;
grant execute on function public.share_survey_report(uuid) to authenticated;
grant execute on function public.get_survey_report(text) to anon, authenticated;
