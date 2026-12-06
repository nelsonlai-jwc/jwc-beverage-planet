-- Delete an exam in any state (Nelson, 2026-12-06): draft, open or closed, with its
-- questions, invitees, attempts and answers. Its photos in exam-media are removed
-- by the app first (storage objects cannot be deleted from SQL).
--
-- Who may delete: the creator, the Super Admin, and an outlet Admin of the exam's
-- outlet. A draft can still be deleted by anyone who runs it (as before), so an
-- outlet's Managers keep deleting drafts in the editor.

create function private.can_delete_exam(p_exam_id uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.exams e
     where e.id = p_exam_id
       and (e.created_by = auth.uid()
            or private.is_admin()
            or (e.status = 'DRAFT' and private.can_manage_exam(e.id))
            or (private.is_outlet_admin() and exists (
                  select 1 from public.user_outlets uo
                   where uo.user_id = auth.uid() and uo.outlet_id = e.outlet_id))));
$$;
grant execute on function private.can_delete_exam(uuid) to authenticated;

create or replace function public.delete_exam(p_exam_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.exams where id = p_exam_id) then
    raise exception 'Exam not found' using errcode = 'P0002';
  end if;
  if not private.can_delete_exam(p_exam_id) then
    raise exception 'Only the creator or an Admin can delete this exam' using errcode = '42501';
  end if;
  -- Attempts (and their answers) first: questions refuse to go while anyone has started.
  delete from public.exam_attempts where exam_id = p_exam_id;
  delete from public.exams where id = p_exam_id;
end;
$$;

create policy exam_media_delete on storage.objects for delete to authenticated
  using (bucket_id = 'exam-media' and private.can_delete_exam(private.exam_of_path(name)));
