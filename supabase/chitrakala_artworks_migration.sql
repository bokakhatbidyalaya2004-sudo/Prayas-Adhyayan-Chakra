-- Run after chitrakala_admissions_migration.sql.
-- Artwork uploads are managed through the authenticated Chitrakala artwork API.

create table if not exists public.chitrakala_artworks (
  id uuid primary key default gen_random_uuid(),
  wing_id text not null references public.wings(id) on delete cascade,
  title text not null default 'Untitled artwork',
  artist_name text not null,
  storage_path text not null unique,
  active boolean not null default true,
  uploaded_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  constraint chitrakala_artworks_title_length check (char_length(title) <= 120),
  constraint chitrakala_artworks_artist_name_length check (
    char_length(trim(artist_name)) between 1 and 120
  )
);

create index if not exists chitrakala_artworks_active_created_idx
  on public.chitrakala_artworks (wing_id, active, created_at desc);

alter table public.chitrakala_artworks enable row level security;
revoke all on public.chitrakala_artworks from anon, authenticated;
grant all on public.chitrakala_artworks to service_role;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'chitrakala-artworks',
  'chitrakala-artworks',
  true,
  8388608,
  array['image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do update
set public = excluded.public,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;
