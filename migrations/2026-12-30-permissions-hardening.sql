-- Twinz Academy — permissions hardening (2026-12-30)
-- Rollback: see bottom of this file.

-- (أ) teachers: القراءة للمالك/الموظف، وللمدرس على صفّه هو بس (مفيش عمولات الزمايل)
drop policy if exists teachers_read on public.teachers;
create policy teachers_read on public.teachers
  for select to authenticated
  using ((center_id = public.my_center_id()) and (public.is_admin() or id = public.my_teacher_id()));

-- (ب) mark_alerts_read: للمالك بس
create or replace function public.mark_alerts_read()
returns jsonb
language plpgsql
security definer
set search_path to 'public', 'pg_temp'
as $function$
begin
  if not public.is_owner() then
    raise exception 'غير مصرح — تعليم التنبيهات كمقروءة للمالك بس';
  end if;
  update public.alerts set read_at = now()
   where center_id = public.my_center_id() and read_at is null;
  return jsonb_build_object('ok', true);
end $function$;

-- (ج) client_errors: ربط السنتر + حدود حجم الصف
drop policy if exists client_errors_ins on public.client_errors;
create policy client_errors_ins on public.client_errors
  for insert to authenticated
  with check (center_id is null or center_id = public.my_center_id());

alter table public.client_errors drop constraint if exists client_errors_page_len;
alter table public.client_errors add constraint client_errors_page_len check (page is null or length(page) <= 200);
alter table public.client_errors drop constraint if exists client_errors_msg_len;
alter table public.client_errors add constraint client_errors_msg_len check (message is null or length(message) <= 1000);
alter table public.client_errors drop constraint if exists client_errors_stack_len;
alter table public.client_errors add constraint client_errors_stack_len check (stack is null or length(stack) <= 4000);
alter table public.client_errors drop constraint if exists client_errors_ua_len;
alter table public.client_errors add constraint client_errors_ua_len check (ua is null or length(ua) <= 500);

-- ROLLBACK (لو احتجنا نرجع):
-- drop policy if exists teachers_read on public.teachers;
-- create policy teachers_read on public.teachers for select to authenticated using (center_id = public.my_center_id());
-- create or replace function public.mark_alerts_read() returns jsonb language plpgsql security definer set search_path to 'public','pg_temp' as $$ begin update public.alerts set read_at = now() where center_id = public.my_center_id() and read_at is null; return jsonb_build_object('ok', true); end $$;
-- drop policy if exists client_errors_ins on public.client_errors;
-- create policy client_errors_ins on public.client_errors for insert to authenticated with check (true);
-- alter table public.client_errors drop constraint if exists client_errors_page_len, drop constraint if exists client_errors_msg_len, drop constraint if exists client_errors_stack_len, drop constraint if exists client_errors_ua_len;
