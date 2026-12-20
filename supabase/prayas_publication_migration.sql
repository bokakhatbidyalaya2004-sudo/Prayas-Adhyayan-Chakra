-- Run after portal_migration.sql, amar_pather_migration.sql, and customer_auth_migration.sql.

insert into public.wings (id, name, kind)
values ('publications', 'Prayas Publication', 'commerce')
on conflict (id) do update set name = excluded.name, kind = excluded.kind;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'prayas-publication-covers',
  'prayas-publication-covers',
  true,
  8388608,
  array['image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do update
set public = excluded.public,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

create table if not exists public.prayas_publication_books (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  slug text not null unique,
  author_name text not null,
  description text not null default '',
  category text not null,
  language text not null default 'Assamese',
  isbn text,
  page_count integer check (page_count is null or page_count > 0),
  price numeric(12,2) not null check (price > 0),
  compare_at_price numeric(12,2) check (compare_at_price is null or compare_at_price >= price),
  cover_image_url text,
  stock_quantity integer not null default 0 check (stock_quantity >= 0),
  is_active boolean not null default true,
  is_featured boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.prayas_publication_order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.ecommerce_orders(id) on delete cascade,
  book_id uuid references public.prayas_publication_books(id) on delete set null,
  book_name text not null,
  author_name text not null,
  quantity integer not null check (quantity > 0),
  unit_price numeric(12,2) not null check (unit_price >= 0),
  line_total numeric(12,2) not null check (line_total >= 0),
  created_at timestamptz not null default now()
);

create index if not exists prayas_publication_books_catalog_idx
  on public.prayas_publication_books (is_active, is_featured desc, name);
create index if not exists prayas_publication_order_items_order_idx
  on public.prayas_publication_order_items (order_id);

alter table public.ecommerce_orders
  add column if not exists updated_at timestamptz not null default now();

alter table public.prayas_publication_books enable row level security;
alter table public.prayas_publication_order_items enable row level security;

grant select on public.prayas_publication_books to anon, authenticated;
grant insert, update, delete on public.prayas_publication_books to authenticated;
grant select on public.prayas_publication_order_items to authenticated;
grant all on public.prayas_publication_books, public.prayas_publication_order_items to service_role;
grant select, update on public.ecommerce_orders to authenticated;
grant all on public.prayas_publication_order_items to service_role;

drop policy if exists "Public reads active Prayas Publication books" on public.prayas_publication_books;
create policy "Public reads active Prayas Publication books"
  on public.prayas_publication_books for select to anon, authenticated
  using (is_active);

drop policy if exists "Prayas Publication admins manage books" on public.prayas_publication_books;
create policy "Prayas Publication admins manage books"
  on public.prayas_publication_books for all to authenticated
  using (public.can_manage_wing('publications'))
  with check (public.can_manage_wing('publications'));

drop policy if exists "Customers and admins read Prayas Publication order items" on public.prayas_publication_order_items;
create policy "Customers and admins read Prayas Publication order items"
  on public.prayas_publication_order_items for select to authenticated
  using (
    exists (
      select 1 from public.ecommerce_orders o
      where o.id = order_id
        and (o.customer_id = (select auth.uid()) or public.can_manage_wing(o.wing_id))
    )
  );

drop policy if exists "Prayas Publication admins update orders" on public.ecommerce_orders;
create policy "Prayas Publication admins update orders"
  on public.ecommerce_orders for update to authenticated
  using (wing_id = 'publications' and public.can_manage_wing('publications'))
  with check (wing_id = 'publications' and public.can_manage_wing('publications'));

drop policy if exists "Public reads Prayas Publication covers" on storage.objects;
create policy "Public reads Prayas Publication covers"
  on storage.objects for select to anon, authenticated
  using (bucket_id = 'prayas-publication-covers');
