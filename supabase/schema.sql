create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  role text not null check (role in ('superadmin', 'school_admin')),
  school_id text,
  created_at timestamptz not null default now(),
  constraint school_admin_has_school check (role <> 'school_admin' or school_id is not null)
);

create table if not exists public.news (
  id uuid primary key default gen_random_uuid(),
  title text not null check (length(title) between 1 and 160),
  category text not null check (
    category in (
      'Politics', 'Sports', 'Assam', 'National', 'International',
      'Entertainment', 'Technology', 'Business', 'Health', 'Science',
      'Environment', 'Government', 'Employment'
    )
  ),
  description text not null check (length(description) between 1 and 300),
  content text not null default '',
  image_url text,
  video_url text,
  link_url text,
  school_id text,
  created_by uuid not null references public.profiles (id),
  published boolean not null default true,
  created_at timestamptz not null default now(),
  constraint news_has_media check (
    nullif(trim(image_url), '') is not null
    or nullif(trim(video_url), '') is not null
  )
);

create index if not exists news_published_created_at_idx
  on public.news (published, created_at desc);
create index if not exists news_school_id_idx
  on public.news (school_id);

alter table public.profiles enable row level security;
alter table public.news enable row level security;

create or replace function public.current_profile_role()
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select role from public.profiles where id = (select auth.uid())
$$;

create or replace function public.current_profile_school_id()
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select school_id from public.profiles where id = (select auth.uid())
$$;

revoke all on function public.current_profile_role() from public;
revoke all on function public.current_profile_school_id() from public;
grant execute on function public.current_profile_role() to authenticated;
grant execute on function public.current_profile_school_id() to authenticated;

grant select on public.profiles to authenticated;
grant select on public.news to anon, authenticated;
grant insert, update, delete on public.news to authenticated;

drop policy if exists "Users can read their own profile" on public.profiles;
create policy "Users can read their own profile"
  on public.profiles for select to authenticated
  using (id = (select auth.uid()));

drop policy if exists "Published news is public" on public.news;
create policy "Published news is public"
  on public.news for select to anon, authenticated
  using (published = true);

drop policy if exists "Admins can read unpublished news in scope" on public.news;
create policy "Admins can read unpublished news in scope"
  on public.news for select to authenticated
  using (
    public.current_profile_role() = 'superadmin'
    or (
      public.current_profile_role() = 'school_admin'
      and (
        school_id = public.current_profile_school_id()
        or created_by = (select auth.uid())
      )
    )
  );

drop policy if exists "Admins can publish news in scope" on public.news;
create policy "Admins can publish news in scope"
  on public.news for insert to authenticated
  with check (
    created_by = (select auth.uid())
    and (
      public.current_profile_role() = 'superadmin'
      or (
        public.current_profile_role() = 'school_admin'
        and school_id = public.current_profile_school_id()
      )
    )
  );

drop policy if exists "Admins can update news in scope" on public.news;
create policy "Admins can update news in scope"
  on public.news for update to authenticated
  using (
    public.current_profile_role() = 'superadmin'
    or (
      public.current_profile_role() = 'school_admin'
      and school_id = public.current_profile_school_id()
    )
  )
  with check (
    public.current_profile_role() = 'superadmin'
    or (
      public.current_profile_role() = 'school_admin'
      and school_id = public.current_profile_school_id()
      and created_by = (select auth.uid())
    )
  );

drop policy if exists "Admins can delete news in scope" on public.news;
create policy "Admins can delete news in scope"
  on public.news for delete to authenticated
  using (
    public.current_profile_role() = 'superadmin'
    or (
      public.current_profile_role() = 'school_admin'
      and (
        school_id = public.current_profile_school_id()
        or created_by = (select auth.uid())
      )
    )
  );
