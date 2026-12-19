-- Chitrakala program timetable, independent of school class sections.
create table if not exists public.chitrakala_timetable_slots (
  id uuid primary key default gen_random_uuid(),
  wing_id text not null references public.wings(id),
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

alter table public.chitrakala_timetable_slots enable row level security;
revoke all on public.chitrakala_timetable_slots from anon, authenticated;
grant all on public.chitrakala_timetable_slots to service_role;
