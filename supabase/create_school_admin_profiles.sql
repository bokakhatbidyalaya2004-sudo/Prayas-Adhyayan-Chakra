-- Create the Auth users first in Supabase Dashboard > Authentication > Users.
-- Replace each placeholder with that user's Auth UUID before running.
-- School admins receive access only to the school_id assigned below.

begin;

insert into public.profiles (id, role, school_id)
values
  (
    'REPLACE_WITH_BOKAKHAT_ADMIN_AUTH_USER_UUID',
    'school_admin',
    'bokakhat-jatiya-bidyalay'
  ),
  (
    'REPLACE_WITH_MOHURAMUKH_ADMIN_AUTH_USER_UUID',
    'school_admin',
    'mohuramukh-jatiya-bidyalay'
  ),
  (
    'REPLACE_WITH_BRAHMAPUTRA_ADMIN_AUTH_USER_UUID',
    'school_admin',
    'brahmaputra-jatiya-bidyalay'
  )
on conflict (id) do update
set role = excluded.role,
    school_id = excluded.school_id;

commit;

select
  p.id as auth_user_id,
  u.email,
  p.role,
  p.school_id,
  s.name as school_name
from public.profiles p
join auth.users u on u.id = p.id
left join public.schools s on s.id = p.school_id
where p.role = 'school_admin'
order by s.name, u.email;
