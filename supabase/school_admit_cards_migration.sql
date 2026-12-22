-- Run after portal_migration.sql and school_admin_fee_types.sql.

create table if not exists public.school_exam_schedules (
  id uuid primary key default gen_random_uuid(),
  school_id text not null references public.schools(id),
  exam_name text not null check (length(trim(exam_name)) between 2 and 160),
  exam_start_date date not null,
  exam_end_date date not null,
  fee_cutoff_month date not null,
  active boolean not null default true,
  created_by uuid references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint exam_schedule_date_order check (exam_end_date >= exam_start_date),
  constraint exam_schedule_cutoff_is_month_start check (extract(day from fee_cutoff_month) = 1)
);

create index if not exists school_exam_schedules_school_active_idx
  on public.school_exam_schedules (school_id, active, exam_start_date);

alter table public.school_exam_schedules enable row level security;

drop policy if exists "Exam schedules visible in school scope" on public.school_exam_schedules;
create policy "Exam schedules visible in school scope"
  on public.school_exam_schedules for select to authenticated
  using (
    public.current_profile_role() = 'superadmin'
    or public.can_manage_school(school_id)
    or exists (
      select 1
      from public.students s
      where s.school_id = school_exam_schedules.school_id
        and s.user_id = (select auth.uid())
        and s.status = 'active'
        and not public.current_profile_must_change_password()
    )
  );

drop policy if exists "School admins manage exam schedules" on public.school_exam_schedules;
create policy "School admins manage exam schedules"
  on public.school_exam_schedules for all to authenticated
  using (public.current_profile_role() = 'superadmin' or public.can_manage_school(school_id))
  with check (public.current_profile_role() = 'superadmin' or public.can_manage_school(school_id));

grant select on public.school_exam_schedules to authenticated;
grant insert, update, delete on public.school_exam_schedules to authenticated;
grant all on public.school_exam_schedules to service_role;
