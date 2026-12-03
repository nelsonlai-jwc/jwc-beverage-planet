-- Staff exams (Nelson, 2026-12-02/03). An Admin or Manager makes an exam for one
-- outlet from that outlet's published menu; AI (or Claude, for the Super Admin)
-- writes the questions; the creator reviews them and publishes; ticked staff sit
-- it with a time limit. Scores are counted here, never in the browser, and the
-- correct answers never leave the database for a staff member until the exam closes.
--
-- Questions: SINGLE (exactly one correct option) or MULTI (two or more correct,
-- scored only when all ticked options are exactly the correct ones). Texts are
-- stored in three languages: {"en": ..., "zh": ..., "ms": ...}. Options:
-- [{"id": "1", "text": {...}, "fixed": false}]; fixed options ("All of the above",
-- "None of the above", True / False) keep their place when options are shuffled.

-- Exams ----------------------------------------------------------------------------

create function private.exam_question_types() returns text[]
language sql immutable set search_path = '' as $$
  select array[
    'PHOTO_EDIT', 'PHOTO_REAL', 'STEP_CHANGED', 'AMOUNT_CHANGED', 'INTRO_TAGS',
    'STEP_ORDER', 'HOT_COLD', 'SIMILAR', 'INGREDIENT_DRINKS', 'CALCULATION',
    'STEP_BLANK', 'TRUE_FALSE', 'PRICE_CATEGORY',
    'CUP_SERVING', 'GARNISH', 'STORAGE', 'TASTE'];
$$;

create table public.exams (
  id uuid primary key default gen_random_uuid(),
  outlet_id uuid not null references public.outlets (id) on delete restrict,
  menu_id uuid not null references public.menus (id) on delete restrict,
  title text not null check (char_length(btrim(title)) between 1 and 100),
  -- Drinks of the menu the questions are about.
  recipe_ids uuid[] not null check (cardinality(recipe_ids) between 1 and 300),
  question_count integer not null check (question_count between 1 and 100),
  question_types text[] not null
    check (cardinality(question_types) >= 1 and question_types <@ private.exam_question_types()),
  -- Share of multiple-choice questions the AI aims for.
  multi_percent integer not null default 40 check (multi_percent in (0, 20, 40, 60)),
  time_limit_minutes integer not null check (time_limit_minutes in (10, 15, 20, 30, 45, 60)),
  pass_percent integer not null default 80 check (pass_percent between 1 and 100),
  open_days integer not null check (open_days in (1, 3, 7, 14)),
  max_attempts integer not null default 1 check (max_attempts between 1 and 3),
  status text not null default 'DRAFT' check (status in ('DRAFT', 'PUBLISHED')),
  published_at timestamptz,
  closes_at timestamptz,
  closed_at timestamptz,
  created_by uuid not null default auth.uid() references public.profiles (id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  revision integer not null default 1,
  check ((status = 'PUBLISHED') = (published_at is not null and closes_at is not null))
);
create index exams_outlet_idx on public.exams (outlet_id, created_at);
create trigger exams_touch before update on public.exams
  for each row execute function private.touch_row();

create table public.exam_invitees (
  exam_id uuid not null references public.exams (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete restrict,
  -- Extra tries the creator gave this person on top of the exam's max_attempts.
  extra_attempts integer not null default 0 check (extra_attempts between 0 and 10),
  primary key (exam_id, user_id)
);
create index exam_invitees_user_idx on public.exam_invitees (user_id);

create function private.exam_text_ok(p_text jsonb) returns boolean
language sql immutable set search_path = '' as $$
  select jsonb_typeof(p_text) = 'object'
     and (select bool_and(coalesce(jsonb_typeof(p_text -> k) = 'string'
                                   and char_length(btrim(p_text ->> k)) between 1 and 2000, false))
            from unnest(array['en', 'zh', 'ms']) k);
$$;

-- Shape of one question: three-language texts, 2-6 options with unique ids, and
-- the right number of correct options for its kind.
create function private.exam_question_ok(p_kind text, p_stem jsonb, p_options jsonb, p_correct text[])
returns boolean
language plpgsql immutable set search_path = '' as $$
declare
  v_ids text[];
begin
  if not coalesce(private.exam_text_ok(p_stem), false) or jsonb_typeof(p_options) <> 'array'
     or jsonb_array_length(p_options) not between 2 and 6 then
    return false;
  end if;
  if exists (
    select 1 from jsonb_array_elements(p_options) o
     where not coalesce(
             jsonb_typeof(o) = 'object'
             and jsonb_typeof(o -> 'id') = 'string' and char_length(o ->> 'id') between 1 and 10
             and private.exam_text_ok(o -> 'text')
             and (not o ? 'fixed' or jsonb_typeof(o -> 'fixed') = 'boolean'), false)) then
    return false;
  end if;
  select array_agg(o ->> 'id') into v_ids from jsonb_array_elements(p_options) o;
  if cardinality(v_ids) <> (select count(distinct x) from unnest(v_ids) x) then
    return false;
  end if;
  if p_correct is null or not (p_correct <@ v_ids)
     or cardinality(p_correct) <> (select count(distinct x) from unnest(p_correct) x) then
    return false;
  end if;
  return case p_kind
    when 'SINGLE' then cardinality(p_correct) = 1
    when 'MULTI' then cardinality(p_correct) between 2 and cardinality(v_ids) - 1
    else false
  end;
end;
$$;

create table public.exam_questions (
  id uuid primary key default gen_random_uuid(),
  exam_id uuid not null references public.exams (id) on delete cascade,
  position integer not null check (position > 0),
  kind text not null check (kind in ('SINGLE', 'MULTI')),
  qtype text not null check (qtype = any (private.exam_question_types()) or qtype = 'MANUAL'),
  stem jsonb not null,
  options jsonb not null,
  correct text[] not null,
  points numeric(5, 1) not null default 1 check (points > 0 and points <= 100),
  -- Where the question comes from, shown to the creator: the drink and e.g. "Step 3".
  recipe_id uuid references public.recipes (id) on delete set null,
  source text check (char_length(source) <= 300),
  -- Recipe photo the question shows (copied into exam-media when published) ...
  source_photo_id uuid references public.media_assets (id) on delete set null,
  -- ... or the exam's own copy / the creator's edited photo, in bucket exam-media.
  image_path text check (char_length(image_path) <= 300),
  -- Photo question whose photo the creator must edit (e.g. in ChatGPT) and upload.
  needs_photo_edit boolean not null default false,
  edit_prompt text check (char_length(edit_prompt) <= 1000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  revision integer not null default 1,
  check (private.exam_question_ok(kind, stem, options, correct)),
  check (not needs_photo_edit or source_photo_id is not null or image_path is not null),
  unique (exam_id, position) deferrable initially deferred
);
create trigger exam_questions_touch before update on public.exam_questions
  for each row execute function private.touch_row();

create table public.exam_attempts (
  id uuid primary key default gen_random_uuid(),
  exam_id uuid not null references public.exams (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete restrict,
  attempt_no integer not null check (attempt_no > 0),
  started_at timestamptz not null default now(),
  deadline_at timestamptz not null,
  submitted_at timestamptz,
  auto_submitted boolean not null default false,
  score numeric(7, 1),
  max_score numeric(7, 1),
  tab_switches integer not null default 0,
  -- This person's question order and, per question id, option order.
  question_order uuid[] not null,
  option_order jsonb not null,
  unique (exam_id, user_id, attempt_no)
);
create index exam_attempts_user_idx on public.exam_attempts (user_id);

create table public.exam_answers (
  attempt_id uuid not null references public.exam_attempts (id) on delete cascade,
  question_id uuid not null references public.exam_questions (id) on delete cascade,
  selected text[] not null,
  updated_at timestamptz not null default now(),
  primary key (attempt_id, question_id)
);

-- Who runs an exam: its creator, the Super Admin, and Managers / outlet Admins of its outlet.
create function private.can_manage_exam(p_exam_id uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.exams e
     where e.id = p_exam_id
       and (e.created_by = auth.uid() or private.is_admin() or private.can_manage_outlet(e.outlet_id)));
$$;

-- Once anyone has started, the exam and its questions no longer change.
create function private.exam_started(p_exam_id uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.exam_attempts a where a.exam_id = p_exam_id);
$$;

create function private.is_exam_invitee(p_exam_id uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.exam_invitees i where i.exam_id = p_exam_id and i.user_id = auth.uid());
$$;
grant execute on function private.can_manage_exam(uuid) to authenticated;
grant execute on function private.exam_started(uuid) to authenticated;
grant execute on function private.is_exam_invitee(uuid) to authenticated;

-- Not security definer: is_api_caller() must see the caller's role.
create function private.exams_guard() returns trigger
language plpgsql set search_path = '' as $$
begin
  if tg_op = 'UPDATE' then
    if new.outlet_id <> old.outlet_id or new.menu_id <> old.menu_id or new.created_by <> old.created_by
       or new.recipe_ids <> old.recipe_ids then
      raise exception 'The outlet, menu and drinks of an exam cannot change' using errcode = '23514';
    end if;
    if private.exam_started(new.id) and (
         new.title <> old.title or new.question_count <> old.question_count
         or new.question_types <> old.question_types or new.time_limit_minutes <> old.time_limit_minutes
         or new.pass_percent <> old.pass_percent or new.open_days <> old.open_days
         or new.max_attempts <> old.max_attempts) then
      raise exception 'Someone has started this exam; it can no longer change' using errcode = '55000';
    end if;
    if new.status = 'PUBLISHED' and old.status = 'PUBLISHED' and new.open_days <> old.open_days then
      new.closes_at := new.published_at + make_interval(days => new.open_days);
    end if;
    return new;
  end if;

  if private.is_api_caller() then
    if not (private.is_admin() or private.is_manager()) then
      raise exception 'Only a Manager or Admin can make an exam' using errcode = '42501';
    end if;
    if not private.can_manage_outlet(new.outlet_id) then
      raise exception 'Choose an outlet you manage' using errcode = '42501';
    end if;
  end if;
  new.status := 'DRAFT';
  new.published_at := null;
  new.closes_at := null;
  new.closed_at := null;
  if not exists (select 1 from public.menus m
                  where m.id = new.menu_id and m.outlet_id = new.outlet_id and m.status = 'PUBLISHED') then
    raise exception 'Choose a published menu of this outlet' using errcode = '23514';
  end if;
  if exists (select unnest(new.recipe_ids) except
             select recipe_id from public.menu_items where menu_id = new.menu_id) then
    raise exception 'Choose drinks of this menu' using errcode = '23514';
  end if;
  return new;
end;
$$;
create trigger exams_guard before insert or update on public.exams
  for each row execute function private.exams_guard();

-- Invitees are active staff of the exam's outlet (or the Super Admin).
create function private.exam_invitees_guard() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'UPDATE' then
    if new.exam_id <> old.exam_id or new.user_id <> old.user_id then
      raise exception 'Only extra attempts can change' using errcode = '23514';
    end if;
    return new;
  end if;
  if not exists (
    select 1 from public.exams e
      join public.profiles p on p.id = new.user_id and p.status = 'ACTIVE'
     where e.id = new.exam_id
       and (p.is_super_admin
            or exists (select 1 from public.user_outlets uo
                        where uo.user_id = new.user_id and uo.outlet_id = e.outlet_id))) then
    raise exception 'Invite active staff of this outlet' using errcode = '23514';
  end if;
  return new;
end;
$$;
create trigger exam_invitees_guard before insert or update on public.exam_invitees
  for each row execute function private.exam_invitees_guard();

-- Questions change only before anyone starts; a published exam keeps only ready
-- questions (every photo question has its photo).
create function private.exam_questions_guard() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_exam uuid := coalesce(new.exam_id, old.exam_id);
begin
  if tg_op = 'UPDATE' and new.exam_id <> old.exam_id then
    raise exception 'A question cannot move to another exam' using errcode = '23514';
  end if;
  if private.exam_started(v_exam) then
    raise exception 'Someone has started this exam; its questions can no longer change' using errcode = '55000';
  end if;
  if tg_op <> 'DELETE'
     and (select status from public.exams where id = v_exam) = 'PUBLISHED'
     and (new.needs_photo_edit or (new.source_photo_id is not null and new.image_path is null)) then
    raise exception 'A published exam needs every photo in place' using errcode = '23514';
  end if;
  return case when tg_op = 'DELETE' then old else new end;
end;
$$;
create trigger exam_questions_guard before insert or update or delete on public.exam_questions
  for each row execute function private.exam_questions_guard();

alter table public.exams enable row level security;
alter table public.exam_invitees enable row level security;
alter table public.exam_questions enable row level security;
alter table public.exam_attempts enable row level security;
alter table public.exam_answers enable row level security;

-- Same rule as can_manage_exam, written on the row so a new row passes too.
create policy exams_select on public.exams for select to authenticated
  using (created_by = auth.uid() or private.is_admin() or private.can_manage_outlet(outlet_id)
         or (status = 'PUBLISHED' and private.is_exam_invitee(id)));
create policy exams_insert on public.exams for insert to authenticated
  with check (created_by = auth.uid());
create policy exams_update on public.exams for update to authenticated
  using (created_by = auth.uid() or private.is_admin() or private.can_manage_outlet(outlet_id))
  with check (created_by = auth.uid() or private.is_admin() or private.can_manage_outlet(outlet_id));
create policy exam_invitees_select on public.exam_invitees for select to authenticated
  using (user_id = auth.uid() or private.can_manage_exam(exam_id));
create policy exam_invitees_insert on public.exam_invitees for insert to authenticated
  with check (private.can_manage_exam(exam_id));
create policy exam_invitees_delete on public.exam_invitees for delete to authenticated
  using (private.can_manage_exam(exam_id) and not private.exam_started(exam_id));
-- Questions (with their answers) are only for those who run the exam; staff get
-- them through get_exam_attempt without the answers.
create policy exam_questions_select on public.exam_questions for select to authenticated
  using (private.can_manage_exam(exam_id));
create policy exam_questions_insert on public.exam_questions for insert to authenticated
  with check (private.can_manage_exam(exam_id));
create policy exam_questions_update on public.exam_questions for update to authenticated
  using (private.can_manage_exam(exam_id)) with check (private.can_manage_exam(exam_id));
create policy exam_questions_delete on public.exam_questions for delete to authenticated
  using (private.can_manage_exam(exam_id));
create policy exam_attempts_select on public.exam_attempts for select to authenticated
  using (user_id = auth.uid() or private.can_manage_exam(exam_id));

revoke all on public.exams, public.exam_invitees, public.exam_questions, public.exam_attempts, public.exam_answers
  from anon, authenticated;
grant select, insert on public.exams to authenticated;
grant update (title, question_count, question_types, multi_percent, time_limit_minutes, pass_percent, open_days, max_attempts, closed_at)
  on public.exams to authenticated;
grant select, insert, delete on public.exam_invitees to authenticated;
grant select, insert, update, delete on public.exam_questions to authenticated;
grant select (id, exam_id, user_id, attempt_no, started_at, deadline_at, submitted_at, auto_submitted,
              score, max_score, tab_switches) on public.exam_attempts to authenticated;

-- Photos ---------------------------------------------------------------------------
-- Private bucket; files under <exam id>/. Uploaded by those who run the exam,
-- readable by them and, once published, by the invited staff.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('exam-media', 'exam-media', false, 10485760, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

create function private.exam_of_path(p_name text) returns uuid
language plpgsql immutable set search_path = '' as $$
begin
  return split_part(p_name, '/', 1)::uuid;
exception when invalid_text_representation then
  return null;
end;
$$;
grant execute on function private.exam_of_path(text) to authenticated;

create function private.can_read_exam_media(p_name text) returns boolean
language sql stable security definer set search_path = '' as $$
  select private.can_manage_exam(private.exam_of_path(p_name))
      or exists (select 1 from public.exams e
                  where e.id = private.exam_of_path(p_name) and e.status = 'PUBLISHED'
                    and private.is_exam_invitee(e.id));
$$;
grant execute on function private.can_read_exam_media(text) to authenticated;

create policy exam_media_upload on storage.objects for insert to authenticated
  with check (bucket_id = 'exam-media' and private.can_manage_exam(private.exam_of_path(name)));
create policy exam_media_read on storage.objects for select to authenticated
  using (bucket_id = 'exam-media' and private.can_read_exam_media(name));

-- Publishing -----------------------------------------------------------------------

create function public.publish_exam(p_exam_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_exam public.exams;
begin
  select * into v_exam from public.exams where id = p_exam_id for update;
  if not found or not private.can_manage_exam(p_exam_id) then
    raise exception 'Exam not found' using errcode = 'P0002';
  end if;
  if v_exam.status <> 'DRAFT' then
    raise exception 'This exam is already published' using errcode = '55000';
  end if;
  if not exists (select 1 from public.exam_questions where exam_id = p_exam_id) then
    raise exception 'Add questions first' using errcode = '23514';
  end if;
  if exists (select 1 from public.exam_questions where exam_id = p_exam_id
              and (needs_photo_edit or (source_photo_id is not null and image_path is null))) then
    raise exception 'Every photo question needs its photo' using errcode = '23514';
  end if;
  if not exists (select 1 from public.exam_invitees where exam_id = p_exam_id) then
    raise exception 'Choose who sits the exam' using errcode = '23514';
  end if;
  update public.exams
     set status = 'PUBLISHED', published_at = now(), closes_at = now() + make_interval(days => open_days)
   where id = p_exam_id;
end;
$$;

-- Delete a draft (nobody has seen it yet) with its questions and invitees.
create function public.delete_exam(p_exam_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not private.can_manage_exam(p_exam_id) then
    raise exception 'Exam not found' using errcode = 'P0002';
  end if;
  if (select status from public.exams where id = p_exam_id) <> 'DRAFT' then
    raise exception 'Only a draft exam can be deleted' using errcode = '55000';
  end if;
  delete from public.exams where id = p_exam_id;
end;
$$;

-- Give one person another try (on top of the exam's attempts).
create function public.grant_exam_retake(p_exam_id uuid, p_user_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not private.can_manage_exam(p_exam_id) then
    raise exception 'Exam not found' using errcode = 'P0002';
  end if;
  update public.exam_invitees set extra_attempts = extra_attempts + 1
   where exam_id = p_exam_id and user_id = p_user_id;
  if not found then
    raise exception 'This person is not invited' using errcode = 'P0002';
  end if;
end;
$$;

-- Sitting the exam -------------------------------------------------------------------

create function private.exam_open(p_exam public.exams) returns boolean
language sql stable set search_path = '' as $$
  select p_exam.status = 'PUBLISHED' and p_exam.closed_at is null and p_exam.closes_at > now();
$$;

-- Count the score of an attempt and close it. A question scores only when the
-- ticked options are exactly its correct options.
create function private.finalize_exam_attempt(p_attempt_id uuid, p_auto boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_attempt public.exam_attempts;
begin
  select * into v_attempt from public.exam_attempts where id = p_attempt_id for update;
  if not found or v_attempt.submitted_at is not null then
    return;
  end if;
  update public.exam_attempts a
     set submitted_at = least(now(), a.deadline_at),
         auto_submitted = p_auto,
         max_score = (select coalesce(sum(q.points), 0) from public.exam_questions q
                       where q.id = any (a.question_order)),
         score = (select coalesce(sum(q.points), 0) from public.exam_questions q
                    join public.exam_answers ans on ans.question_id = q.id and ans.attempt_id = a.id
                   where q.id = any (a.question_order)
                     and (select array_agg(x order by x) from unnest(ans.selected) x)
                         = (select array_agg(x order by x) from unnest(q.correct) x))
   where a.id = p_attempt_id;
end;
$$;

-- Attempts whose time ran out while nobody was there are counted as handed in.
create function private.finalize_expired_exam_attempts(p_exam_id uuid, p_user_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_id uuid;
begin
  for v_id in
    select id from public.exam_attempts
     where submitted_at is null and deadline_at <= now()
       and (p_exam_id is null or exam_id = p_exam_id)
       and (p_user_id is null or user_id = p_user_id)
  loop
    perform private.finalize_exam_attempt(v_id, true);
  end loop;
end;
$$;

-- Start (or continue) my attempt. Errors: P0002 not invited, 55000 closed,
-- 54000 no attempts left.
create function public.start_exam(p_exam_id uuid) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_exam public.exams;
  v_allowed integer;
  v_used integer;
  v_id uuid;
begin
  select e.* into v_exam from public.exams e where e.id = p_exam_id;
  select v_exam.max_attempts + i.extra_attempts into v_allowed
    from public.exam_invitees i where i.exam_id = p_exam_id and i.user_id = auth.uid();
  if v_exam.id is null or v_allowed is null or v_exam.status <> 'PUBLISHED' then
    raise exception 'Exam not found' using errcode = 'P0002';
  end if;
  perform private.finalize_expired_exam_attempts(p_exam_id, auth.uid());
  select id into v_id from public.exam_attempts
   where exam_id = p_exam_id and user_id = auth.uid() and submitted_at is null;
  if v_id is not null then
    return v_id;
  end if;
  if not private.exam_open(v_exam) then
    raise exception 'This exam is closed' using errcode = '55000';
  end if;
  select count(*) into v_used from public.exam_attempts where exam_id = p_exam_id and user_id = auth.uid();
  if v_used >= v_allowed then
    raise exception 'No attempts left' using errcode = '54000';
  end if;
  if not exists (select 1 from public.exam_questions where exam_id = p_exam_id) then
    raise exception 'Exam not found' using errcode = 'P0002';
  end if;

  insert into public.exam_attempts (exam_id, user_id, attempt_no, deadline_at, question_order, option_order)
  select p_exam_id, auth.uid(), v_used + 1,
         least(now() + make_interval(mins => v_exam.time_limit_minutes), v_exam.closes_at),
         (select array_agg(id order by random()) from public.exam_questions where exam_id = p_exam_id),
         (select jsonb_object_agg(q.id, (
            select jsonb_agg(o ->> 'id' order by coalesce((o ->> 'fixed')::boolean, false), case
                     when coalesce((o ->> 'fixed')::boolean, false) then n::double precision else random() end)
              from jsonb_array_elements(q.options) with ordinality as x (o, n)))
            from public.exam_questions q where q.exam_id = p_exam_id)
  returning id into v_id;
  return v_id;
end;
$$;

-- My attempt as the exam page shows it: questions and options in my order,
-- without the answers, plus what I ticked. Closes it when time is up.
create function public.get_exam_attempt(p_attempt_id uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_attempt public.exam_attempts;
begin
  select * into v_attempt from public.exam_attempts where id = p_attempt_id and user_id = auth.uid();
  if not found then
    return null;
  end if;
  if v_attempt.submitted_at is null and v_attempt.deadline_at <= now() then
    perform private.finalize_exam_attempt(p_attempt_id, true);
    select * into v_attempt from public.exam_attempts where id = p_attempt_id;
  end if;
  return (
    select jsonb_build_object(
      'id', v_attempt.id,
      'exam_id', e.id,
      'title', e.title,
      'outlet', (select name from public.outlets where id = e.outlet_id),
      'attempt_no', v_attempt.attempt_no,
      'started_at', v_attempt.started_at,
      'deadline_at', v_attempt.deadline_at,
      'submitted_at', v_attempt.submitted_at,
      'now', now(),
      'score', v_attempt.score,
      'max_score', v_attempt.max_score,
      'pass_percent', e.pass_percent,
      'questions', (
        select coalesce(jsonb_agg(jsonb_build_object(
                 'id', q.id,
                 'kind', q.kind,
                 'points', q.points,
                 'stem', q.stem,
                 'image_path', q.image_path,
                 'options', (
                   select jsonb_agg(jsonb_build_object('id', o ->> 'id', 'text', o -> 'text') order by k.n)
                     from jsonb_array_elements_text(v_attempt.option_order -> q.id::text) with ordinality as k (oid, n)
                     join jsonb_array_elements(q.options) o on o ->> 'id' = k.oid),
                 'selected', coalesce((select to_jsonb(a.selected) from public.exam_answers a
                                        where a.attempt_id = v_attempt.id and a.question_id = q.id), '[]'::jsonb))
               order by qo.n), '[]'::jsonb)
          from unnest(v_attempt.question_order) with ordinality as qo (qid, n)
          join public.exam_questions q on q.id = qo.qid))
      from public.exams e where e.id = v_attempt.exam_id);
end;
$$;

-- Save one answer (empty clears it). Errors: P0002 not mine, 55000 handed in or time up.
create function public.save_exam_answer(p_attempt_id uuid, p_question_id uuid, p_selected text[]) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_attempt public.exam_attempts;
  v_question public.exam_questions;
begin
  select * into v_attempt from public.exam_attempts where id = p_attempt_id and user_id = auth.uid();
  if not found then
    raise exception 'Attempt not found' using errcode = 'P0002';
  end if;
  -- A few seconds of grace for an answer sent just before time ran out.
  if v_attempt.submitted_at is not null or now() > v_attempt.deadline_at + interval '10 seconds' then
    raise exception 'This attempt is closed' using errcode = '55000';
  end if;
  select * into v_question from public.exam_questions
   where id = p_question_id and id = any (v_attempt.question_order);
  if not found then
    raise exception 'Question not found' using errcode = 'P0002';
  end if;
  if coalesce(cardinality(p_selected), 0) = 0 then
    delete from public.exam_answers where attempt_id = p_attempt_id and question_id = p_question_id;
    return;
  end if;
  if not (p_selected <@ (select array_agg(o ->> 'id') from jsonb_array_elements(v_question.options) o))
     or (v_question.kind = 'SINGLE' and cardinality(p_selected) > 1) then
    raise exception 'Choose options of this question' using errcode = '23514';
  end if;
  insert into public.exam_answers (attempt_id, question_id, selected)
  values (p_attempt_id, p_question_id, (select array_agg(distinct x) from unnest(p_selected) x))
  on conflict (attempt_id, question_id) do update set selected = excluded.selected, updated_at = now();
end;
$$;

create function public.note_exam_tab_switch(p_attempt_id uuid) returns void
language sql security definer set search_path = '' as $$
  update public.exam_attempts set tab_switches = tab_switches + 1
   where id = p_attempt_id and user_id = auth.uid() and submitted_at is null;
$$;

-- Hand in my attempt; returns the score.
create function public.submit_exam_attempt(p_attempt_id uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_attempt public.exam_attempts;
begin
  select * into v_attempt from public.exam_attempts where id = p_attempt_id and user_id = auth.uid();
  if not found then
    raise exception 'Attempt not found' using errcode = 'P0002';
  end if;
  perform private.finalize_exam_attempt(p_attempt_id, v_attempt.deadline_at <= now());
  return (select jsonb_build_object('score', a.score, 'max_score', a.max_score,
                                    'passed', a.score * 100 >= e.pass_percent * a.max_score)
            from public.exam_attempts a join public.exams e on e.id = a.exam_id where a.id = p_attempt_id);
end;
$$;

-- Lists and results ---------------------------------------------------------------

-- Published exams I am invited to, with my progress and best score.
create function public.my_exams() returns jsonb
language plpgsql security definer set search_path = '' as $$
begin
  perform private.finalize_expired_exam_attempts(null, auth.uid());
  return (
    select coalesce(jsonb_agg(row order by (row ->> 'open')::boolean desc, row ->> 'closes_at'), '[]'::jsonb)
      from (
        select jsonb_build_object(
          'id', e.id,
          'title', e.title,
          'outlet', o.name,
          'closes_at', e.closes_at,
          'open', private.exam_open(e),
          'closed', not private.exam_open(e),
          'time_limit_minutes', e.time_limit_minutes,
          'pass_percent', e.pass_percent,
          'questions', (select count(*) from public.exam_questions q where q.exam_id = e.id),
          'total_points', (select coalesce(sum(points), 0) from public.exam_questions q where q.exam_id = e.id),
          'allowed', e.max_attempts + i.extra_attempts,
          'used', (select count(*) from public.exam_attempts a where a.exam_id = e.id and a.user_id = auth.uid()),
          'in_progress', (select a.id from public.exam_attempts a
                           where a.exam_id = e.id and a.user_id = auth.uid() and a.submitted_at is null),
          'best_score', b.score,
          'best_max', b.max_score,
          'passed', b.score * 100 >= e.pass_percent * b.max_score) as row
          from public.exam_invitees i
          join public.exams e on e.id = i.exam_id and e.status = 'PUBLISHED'
          join public.outlets o on o.id = e.outlet_id
          left join lateral (
            select a.score, a.max_score from public.exam_attempts a
             where a.exam_id = e.id and a.user_id = auth.uid() and a.submitted_at is not null
             order by a.score desc, a.submitted_at limit 1) b on true
         where i.user_id = auth.uid()) rows);
end;
$$;

-- One attempt question by question with the answers: for those who run the exam,
-- or for the person themself once the exam has closed.
create function private.exam_attempt_sheet(p_attempt public.exam_attempts) returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object(
           'id', q.id,
           'kind', q.kind,
           'qtype', q.qtype,
           'points', q.points,
           'stem', q.stem,
           'image_path', q.image_path,
           'options', (
             select jsonb_agg(jsonb_build_object('id', o ->> 'id', 'text', o -> 'text') order by k.n)
               from jsonb_array_elements_text(p_attempt.option_order -> q.id::text) with ordinality as k (oid, n)
               join jsonb_array_elements(q.options) o on o ->> 'id' = k.oid),
           'correct', to_jsonb(q.correct),
           'selected', coalesce(to_jsonb(a.selected), '[]'::jsonb),
           'right', a.selected is not null
                    and (select array_agg(x order by x) from unnest(a.selected) x)
                        = (select array_agg(x order by x) from unnest(q.correct) x))
         order by qo.n), '[]'::jsonb)
    from unnest(p_attempt.question_order) with ordinality as qo (qid, n)
    join public.exam_questions q on q.id = qo.qid
    left join public.exam_answers a on a.attempt_id = p_attempt.id and a.question_id = q.id;
$$;

-- My attempts of one exam; once it has closed, my best attempt with the answers.
create function public.my_exam_result(p_exam_id uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_exam public.exams;
  v_best public.exam_attempts;
begin
  select * into v_exam from public.exams where id = p_exam_id and status = 'PUBLISHED';
  if not found or not private.is_exam_invitee(p_exam_id) then
    return null;
  end if;
  perform private.finalize_expired_exam_attempts(p_exam_id, auth.uid());
  select * into v_best from public.exam_attempts
   where exam_id = p_exam_id and user_id = auth.uid() and submitted_at is not null
   order by score desc, submitted_at limit 1;
  return jsonb_build_object(
    'id', v_exam.id,
    'title', v_exam.title,
    'outlet', (select name from public.outlets where id = v_exam.outlet_id),
    'closes_at', v_exam.closes_at,
    'closed', not private.exam_open(v_exam),
    'pass_percent', v_exam.pass_percent,
    'attempts', (select coalesce(jsonb_agg(jsonb_build_object(
                   'attempt_no', a.attempt_no, 'started_at', a.started_at, 'submitted_at', a.submitted_at,
                   'score', a.score, 'max_score', a.max_score,
                   'passed', a.score * 100 >= v_exam.pass_percent * a.max_score) order by a.attempt_no), '[]'::jsonb)
                   from public.exam_attempts a where a.exam_id = p_exam_id and a.user_id = auth.uid()),
    'sheet', case when not private.exam_open(v_exam) and v_best.id is not null
                  then private.exam_attempt_sheet(v_best) end);
end;
$$;

-- Results for those who run the exam: each invitee, and how often each question was answered right.
create function public.exam_results(p_exam_id uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_exam public.exams;
begin
  select * into v_exam from public.exams where id = p_exam_id;
  if not found or not private.can_manage_exam(p_exam_id) then
    return null;
  end if;
  perform private.finalize_expired_exam_attempts(p_exam_id, null);
  return jsonb_build_object(
    'people', (
      select coalesce(jsonb_agg(jsonb_build_object(
               'user_id', p.id,
               'name', coalesce(nullif(p.full_name, ''), p.email),
               'allowed', v_exam.max_attempts + i.extra_attempts,
               'used', (select count(*) from public.exam_attempts a where a.exam_id = p_exam_id and a.user_id = p.id),
               'in_progress', exists (select 1 from public.exam_attempts a
                                       where a.exam_id = p_exam_id and a.user_id = p.id and a.submitted_at is null),
               'best_attempt_id', b.id,
               'score', b.score,
               'max_score', b.max_score,
               'passed', b.score * 100 >= v_exam.pass_percent * b.max_score,
               'seconds', extract(epoch from b.submitted_at - b.started_at)::integer,
               'auto_submitted', b.auto_submitted,
               'tab_switches', (select coalesce(sum(a.tab_switches), 0) from public.exam_attempts a
                                 where a.exam_id = p_exam_id and a.user_id = p.id))
             order by b.score desc nulls last, p.full_name), '[]'::jsonb)
        from public.exam_invitees i
        join public.profiles p on p.id = i.user_id
        left join lateral (
          select a.* from public.exam_attempts a
           where a.exam_id = p_exam_id and a.user_id = i.user_id and a.submitted_at is not null
           order by a.score desc, a.submitted_at limit 1) b on true
       where i.exam_id = p_exam_id),
    'questions', (
      select coalesce(jsonb_agg(jsonb_build_object(
               'id', q.id, 'position', q.position, 'stem', q.stem, 'recipe_id', q.recipe_id,
               'answered', s.answered, 'right', s.right_count) order by q.position), '[]'::jsonb)
        from public.exam_questions q
        left join lateral (
          select count(*) as answered,
                 count(*) filter (where (select array_agg(x order by x) from unnest(ans.selected) x)
                                        = (select array_agg(x order by x) from unnest(q.correct) x)) as right_count
            from (select distinct on (a.user_id) a.id from public.exam_attempts a
                   where a.exam_id = p_exam_id and a.submitted_at is not null
                   order by a.user_id, a.score desc, a.submitted_at) best
            left join public.exam_answers ans on ans.attempt_id = best.id and ans.question_id = q.id) s on true
       where q.exam_id = p_exam_id));
end;
$$;

-- One person's attempt with the answers, for those who run the exam.
create function public.exam_attempt_detail(p_attempt_id uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_attempt public.exam_attempts;
begin
  select * into v_attempt from public.exam_attempts where id = p_attempt_id;
  if not found or not private.can_manage_exam(v_attempt.exam_id) then
    return null;
  end if;
  return jsonb_build_object(
    'id', v_attempt.id,
    'exam_id', v_attempt.exam_id,
    'name', (select coalesce(nullif(full_name, ''), email) from public.profiles where id = v_attempt.user_id),
    'attempt_no', v_attempt.attempt_no,
    'started_at', v_attempt.started_at,
    'submitted_at', v_attempt.submitted_at,
    'score', v_attempt.score,
    'max_score', v_attempt.max_score,
    'tab_switches', v_attempt.tab_switches,
    'sheet', private.exam_attempt_sheet(v_attempt));
end;
$$;

revoke all on function public.publish_exam(uuid), public.delete_exam(uuid), public.grant_exam_retake(uuid, uuid),
  public.start_exam(uuid), public.get_exam_attempt(uuid), public.save_exam_answer(uuid, uuid, text[]),
  public.note_exam_tab_switch(uuid), public.submit_exam_attempt(uuid), public.my_exams(),
  public.my_exam_result(uuid), public.exam_results(uuid), public.exam_attempt_detail(uuid)
  from public, anon;
grant execute on function public.publish_exam(uuid), public.delete_exam(uuid), public.grant_exam_retake(uuid, uuid),
  public.start_exam(uuid), public.get_exam_attempt(uuid), public.save_exam_answer(uuid, uuid, text[]),
  public.note_exam_tab_switch(uuid), public.submit_exam_attempt(uuid), public.my_exams(),
  public.my_exam_result(uuid), public.exam_results(uuid), public.exam_attempt_detail(uuid)
  to authenticated;
