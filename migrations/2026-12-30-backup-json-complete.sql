-- النسخة اليومية كانت ناقصة 6 جداول مهمة (الباكدجات وحصصها وسجل حالات الطلاب والإشعارات وإعداداتها وحالة البوت)
-- ROLLBACK: استرجع نسخة الدالة القديمة من migrations/ أو من backup-cron.sql
create or replace function public.backup_json(p_center uuid)
returns jsonb
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select jsonb_build_object(
    'exported_at', to_jsonb(now()),
    'center_id', to_jsonb(p_center),
    'centers',      (select coalesce(jsonb_agg(to_jsonb(t)), '[]'::jsonb) from public.centers t where t.id = p_center),
    'settings',     (select coalesce(jsonb_agg(to_jsonb(t)), '[]'::jsonb) from public.settings t where t.center_id = p_center),
    'branches',     (select coalesce(jsonb_agg(to_jsonb(t)), '[]'::jsonb) from public.branches t where t.center_id = p_center),
    'subjects',     (select coalesce(jsonb_agg(to_jsonb(t)), '[]'::jsonb) from public.subjects t where t.center_id = p_center),
    'teachers',     (select coalesce(jsonb_agg(to_jsonb(t)), '[]'::jsonb) from public.teachers t where t.center_id = p_center),
    'groups',       (select coalesce(jsonb_agg(to_jsonb(t)), '[]'::jsonb) from public.groups t where t.center_id = p_center),
    'students',     (select coalesce(jsonb_agg(to_jsonb(t)), '[]'::jsonb) from public.students t where t.center_id = p_center),
    'attendance',   (select coalesce(jsonb_agg(to_jsonb(t)), '[]'::jsonb) from public.attendance t where t.center_id = p_center),
    'payments',     (select coalesce(jsonb_agg(to_jsonb(t)), '[]'::jsonb) from public.payments t where t.center_id = p_center),
    'expenses',     (select coalesce(jsonb_agg(to_jsonb(t)), '[]'::jsonb) from public.expenses t where t.center_id = p_center),
    'cash_sessions',(select coalesce(jsonb_agg(to_jsonb(t)), '[]'::jsonb) from public.cash_sessions t where t.center_id = p_center),
    'exams',        (select coalesce(jsonb_agg(to_jsonb(t)), '[]'::jsonb) from public.exams t where t.center_id = p_center),
    'exam_scores',  (select coalesce(jsonb_agg(to_jsonb(t)), '[]'::jsonb) from public.exam_scores t where t.center_id = p_center),
    'alerts',       (select coalesce(jsonb_agg(to_jsonb(t)), '[]'::jsonb) from public.alerts t where t.center_id = p_center),
    'scan_log',     (select coalesce(jsonb_agg(to_jsonb(t)), '[]'::jsonb) from public.scan_log t where t.center_id = p_center),
    'parent_links', (select coalesce(jsonb_agg(to_jsonb(t)), '[]'::jsonb) from public.parent_links t where t.center_id = p_center),
    'profiles',     (select coalesce(jsonb_agg(to_jsonb(t)), '[]'::jsonb) from public.profiles t where t.center_id = p_center),
    'audit_log',    (select coalesce(jsonb_agg(to_jsonb(t)), '[]'::jsonb) from public.audit_log t where t.center_id = p_center),
    'packages',        (select coalesce(jsonb_agg(to_jsonb(t)), '[]'::jsonb) from public.packages t where t.center_id = p_center),
    'package_uses',    (select coalesce(jsonb_agg(to_jsonb(t)), '[]'::jsonb) from public.package_uses t where t.center_id = p_center),
    'student_status_log', (select coalesce(jsonb_agg(to_jsonb(t)), '[]'::jsonb) from public.student_status_log t where t.center_id = p_center),
    'notifications',   (select coalesce(jsonb_agg(to_jsonb(t)), '[]'::jsonb) from public.notifications t where t.center_id = p_center),
    'notif_settings',  (select coalesce(jsonb_agg(to_jsonb(t)), '[]'::jsonb) from public.notif_settings t where t.center_id = p_center),
    'telegram_state',  (select coalesce(jsonb_agg(to_jsonb(t)), '[]'::jsonb) from public.telegram_state t where t.center_id = p_center)
  );
$$;
revoke all on function public.backup_json(uuid) from public;
