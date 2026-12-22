create table if not exists public.school_class_fee_breakdowns (
  id uuid primary key default gen_random_uuid(),
  school_id text not null references public.schools(id) on delete cascade,
  class_name text not null,
  fee_category text not null check (
    fee_category in (
      'admission',
      'exam',
      'training',
      'library_science_laboratory',
      'annual_function',
      'development',
      'co_curriculum',
      'sports',
      'id',
      'office',
      'electricity'
    )
  ),
  new_admission_amount numeric(12, 2) not null default 0 check (new_admission_amount >= 0),
  renewal_amount numeric(12, 2) not null default 0 check (renewal_amount >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (school_id, class_name, fee_category)
);

create index if not exists school_class_fee_breakdowns_school_class_idx
  on public.school_class_fee_breakdowns (school_id, class_name);

alter table public.school_class_fee_breakdowns enable row level security;

grant select on public.school_class_fee_breakdowns to anon, authenticated;
grant insert, update, delete on public.school_class_fee_breakdowns to authenticated;
grant all on public.school_class_fee_breakdowns to service_role;

drop policy if exists "Public can read class fee breakdowns" on public.school_class_fee_breakdowns;
drop policy if exists "School admins manage class fee breakdowns" on public.school_class_fee_breakdowns;

create policy "Public can read class fee breakdowns"
  on public.school_class_fee_breakdowns for select to anon, authenticated
  using (true);

create policy "School admins manage class fee breakdowns"
  on public.school_class_fee_breakdowns for all to authenticated
  using (public.can_manage_school(school_id))
  with check (public.can_manage_school(school_id));
