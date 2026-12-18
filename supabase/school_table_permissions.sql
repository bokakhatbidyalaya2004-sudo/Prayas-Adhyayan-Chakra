grant select on table public.schools to anon, authenticated, service_role;
grant select on table public.profiles to authenticated;
grant all on table public.profiles to service_role;
grant select, insert, update, delete on table public.staff to authenticated, service_role;
grant select, insert, update, delete on table public.staff_compensation to authenticated, service_role;
