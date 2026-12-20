-- Apply after portal_migration.sql if Kabya Kanon admins see
-- "permission denied for table expenses".
-- Existing expense RLS policies still restrict access to the caller's scope.
grant select, insert, update, delete on public.expenses to authenticated;
grant select, insert, update, delete on public.expenses to service_role;
