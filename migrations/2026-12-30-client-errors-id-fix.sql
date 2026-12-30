-- Twinz Academy — إصلاح: client_errors.id كان بدون default
-- النتيجة: كل محاولات تسجيل الأخطاء من التطبيق كانت بتفشل (حتى للمالك).
-- ROLLBACK: alter table public.client_errors alter column id drop default;

alter table public.client_errors
  alter column id set default nextval('public.client_errors_id_seq');

grant usage, select on sequence public.client_errors_id_seq to authenticated;
grant usage, select on sequence public.client_errors_id_seq to anon;

select setval('public.client_errors_id_seq',
              greatest(coalesce((select max(id) from public.client_errors), 0), 1), true);
