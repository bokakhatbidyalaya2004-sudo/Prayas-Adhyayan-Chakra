-- Run after portal_migration.sql when upgrading an existing database.
alter table public.school_notifications
  add column if not exists link_url text;
