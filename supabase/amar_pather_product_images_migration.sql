-- Run after amar_pather_migration.sql on existing Amar Pather installations.
-- Product images are uploaded by the authenticated admin API and served publicly.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'amar-pather-products',
  'amar-pather-products',
  true,
  8388608,
  array['image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do update
set public = excluded.public,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;
