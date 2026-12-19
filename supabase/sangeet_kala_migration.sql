-- Run after portal_migration.sql, admissions_migration.sql, and
-- chitrakala_admissions_migration.sql.
-- Adds Sangeet-specific instrument selection and timetable data.

alter table public.admissions
  add column if not exists requested_instrument text;

alter table public.students
  add column if not exists instrument text;

grant select (requested_instrument) on public.admissions to authenticated;
grant select (instrument) on public.students to authenticated;

create table if not exists public.sangeet_timetable_slots (
  id uuid primary key default gen_random_uuid(),
  wing_id text not null references public.wings(id)
    check (wing_id = 'sangeet-kala-academy'),
  class_name text not null,
  instrument text not null,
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
  unique (wing_id, class_name, instrument, weekday, period_number)
);

alter table public.sangeet_timetable_slots enable row level security;
revoke all on public.sangeet_timetable_slots from anon, authenticated;
grant all on public.sangeet_timetable_slots to service_role;

create table if not exists public.sangeet_gallery_items (
  id uuid primary key default gen_random_uuid(),
  wing_id text not null references public.wings(id)
    check (wing_id = 'sangeet-kala-academy'),
  title text not null default 'Untitled performance',
  performer_name text not null,
  storage_path text not null unique,
  active boolean not null default true,
  uploaded_by uuid references auth.users(id),
  created_at timestamptz not null default now(),
  constraint sangeet_gallery_title_length check (char_length(title) <= 120),
  constraint sangeet_gallery_performer_length check (
    char_length(trim(performer_name)) between 1 and 120
  )
);

create index if not exists sangeet_gallery_active_created_idx
  on public.sangeet_gallery_items (wing_id, active, created_at desc);

alter table public.sangeet_gallery_items enable row level security;
revoke all on public.sangeet_gallery_items from anon, authenticated;
grant all on public.sangeet_gallery_items to service_role;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'sangeet-gallery',
  'sangeet-gallery',
  true,
  8388608,
  array['image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do update
set public = excluded.public,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;
