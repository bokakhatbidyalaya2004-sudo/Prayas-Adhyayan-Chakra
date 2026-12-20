create table if not exists public.customer_auth_identities (
  user_id uuid primary key references auth.users(id) on delete cascade,
  phone text not null unique,
  email text,
  auth_email text not null unique,
  created_at timestamptz not null default now()
);

create unique index if not exists customer_auth_identities_email_lower_idx
  on public.customer_auth_identities (lower(email))
  where email is not null;

alter table public.customer_auth_identities enable row level security;
revoke all on table public.customer_auth_identities from public, anon, authenticated;
grant all on table public.customer_auth_identities to service_role;

insert into public.customer_auth_identities (user_id, phone, email, auth_email)
select u.id, u.phone, lower(u.email), lower(u.email)
from auth.users u
join public.profiles p on p.id = u.id
where p.role = 'customer'
  and p.active
  and u.phone is not null
  and u.email is not null
on conflict (user_id) do nothing;

create or replace function public.find_legacy_customer_by_phone(p_phone text)
returns table (user_id uuid, auth_email text)
language sql
stable
security definer
set search_path = ''
as $$
  select u.id, u.email
  from auth.users u
  join public.profiles p on p.id = u.id
  where u.phone = p_phone
    and p.role = 'customer'
    and p.active
  limit 2;
$$;

revoke all on function public.find_legacy_customer_by_phone(text) from public, anon, authenticated;
grant execute on function public.find_legacy_customer_by_phone(text) to service_role;
