-- Run after portal_migration.sql, admissions_migration.sql, and
-- chitrakala_admissions_migration.sql. Kabya Kanon has no admission fee;
-- monthly fees remain in the shared fee_structures table.

create table if not exists public.kabya_kanon_timetable_slots (
  id uuid primary key default gen_random_uuid(),
  wing_id text not null references public.wings(id)
    check (wing_id = 'prayas-kabya-kanon'),
  class_name text not null,
  subject text not null,
  weekday smallint not null check (weekday between 1 and 7),
  period_number smallint not null check (period_number between 1 and 20),
  starts_at time not null,
  ends_at time not null,
  instructor text,
  room text,
  created_by uuid references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (ends_at > starts_at),
  unique (wing_id, class_name, weekday, period_number)
);

alter table public.kabya_kanon_timetable_slots enable row level security;
revoke all on public.kabya_kanon_timetable_slots from anon, authenticated;
grant all on public.kabya_kanon_timetable_slots to service_role;

create table if not exists public.kabya_kanon_literary_works (
  id uuid primary key default gen_random_uuid(),
  wing_id text not null references public.wings(id)
    check (wing_id = 'prayas-kabya-kanon'),
  title text not null,
  author_name text not null,
  storage_path text not null unique,
  active boolean not null default true,
  uploaded_by uuid references auth.users(id),
  created_at timestamptz not null default now(),
  constraint kabya_kanon_title_length check (
    char_length(trim(title)) between 1 and 120
  ),
  constraint kabya_kanon_author_length check (
    char_length(trim(author_name)) between 1 and 120
  )
);

create index if not exists kabya_kanon_literary_works_active_idx
  on public.kabya_kanon_literary_works (wing_id, active, created_at desc);

alter table public.kabya_kanon_literary_works enable row level security;
revoke all on public.kabya_kanon_literary_works from anon, authenticated;
grant all on public.kabya_kanon_literary_works to service_role;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'kabya-kanon-literary',
  'kabya-kanon-literary',
  true,
  8388608,
  array['image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do update
set public = excluded.public,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;