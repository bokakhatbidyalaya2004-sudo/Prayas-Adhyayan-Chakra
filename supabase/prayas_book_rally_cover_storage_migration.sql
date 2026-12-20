-- Run after prayas_book_rally_migration.sql if cover uploads report "Bucket not found".

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'prayas-book-rally-covers',
  'prayas-book-rally-covers',
  true,
  8388608,
  array['image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do update
set public = excluded.public,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;
