-- Run after portal_migration.sql, amar_pather_migration.sql, and customer_auth_migration.sql.

insert into public.wings (id, name, kind)
values ('prayas-book-rally', 'Prayas Book Rally', 'commerce')
on conflict (id) do update set name = excluded.name, kind = excluded.kind;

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

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'prayas-book-rally-manuscripts',
  'prayas-book-rally-manuscripts',
  false,
  10485760,
  array['application/pdf']
)
on conflict (id) do update
set public = excluded.public,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

create table if not exists public.prayas_book_rally_books (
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

create table if not exists public.prayas_book_rally_publication_requests (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references auth.users(id) on delete cascade,
  title text not null check (length(trim(title)) between 2 and 160),
  author_name text not null check (length(trim(author_name)) between 2 and 120),
  email text not null check (length(trim(email)) between 3 and 254),
  phone text not null check (length(trim(phone)) between 7 and 20),
  category text not null check (length(trim(category)) between 2 and 80),
  synopsis text not null check (length(trim(synopsis)) between 20 and 4000),
  sample_text text check (sample_text is null or length(sample_text) <= 12000),
  manuscript_path text,
  status text not null default 'pending' check (status in ('pending', 'reviewing', 'accepted', 'declined')),
  admin_note text check (admin_note is null or length(admin_note) <= 2000),
  reviewed_by uuid references auth.users(id),
  reviewed_at timestamptz,
  created_at timestamptz not null default now()
);

alter table public.prayas_book_rally_publication_requests
  add column if not exists manuscript_path text;

create index if not exists prayas_book_rally_books_catalog_idx
  on public.prayas_book_rally_books (is_active, is_featured desc, name);
create index if not exists prayas_book_rally_requests_customer_idx
  on public.prayas_book_rally_publication_requests (customer_id, created_at desc);
create index if not exists prayas_book_rally_requests_status_idx
  on public.prayas_book_rally_publication_requests (status, created_at desc);

create table if not exists public.prayas_book_rally_order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.ecommerce_orders(id) on delete cascade,
  book_id uuid references public.prayas_book_rally_books(id) on delete set null,
  book_name text not null,
  author_name text not null,
  quantity integer not null check (quantity > 0),
  unit_price numeric(12,2) not null check (unit_price >= 0),
  line_total numeric(12,2) not null check (line_total >= 0),
  created_at timestamptz not null default now()
);

alter table public.ecommerce_orders
  add column if not exists customer_name text,
  add column if not exists customer_email text,
  add column if not exists customer_phone text,
  add column if not exists delivery_address text,
  add column if not exists delivery_district text,
  add column if not exists delivery_postal_code text,
  add column if not exists payment_method text not null default 'sbiepay',
  add column if not exists payment_reference text,
  add column if not exists updated_at timestamptz not null default now();

alter table public.ecommerce_orders
  drop constraint if exists ecommerce_orders_payment_method_check;
alter table public.ecommerce_orders
  add constraint ecommerce_orders_payment_method_check
  check (payment_method in ('cash_on_delivery', 'upi', 'sbiepay'));

alter table public.prayas_book_rally_books enable row level security;
alter table public.prayas_book_rally_publication_requests enable row level security;
alter table public.prayas_book_rally_order_items enable row level security;

grant select on public.prayas_book_rally_books to anon, authenticated;
grant insert, update, delete on public.prayas_book_rally_books to authenticated;
grant select, insert on public.prayas_book_rally_publication_requests to authenticated;
grant select on public.prayas_book_rally_order_items to authenticated;
grant all on public.prayas_book_rally_books,
  public.prayas_book_rally_publication_requests,
  public.prayas_book_rally_order_items to service_role;

drop policy if exists "Public reads active Prayas Book Rally books" on public.prayas_book_rally_books;
create policy "Public reads active Prayas Book Rally books"
  on public.prayas_book_rally_books for select to anon, authenticated
  using (is_active);

drop policy if exists "Prayas Book Rally admins manage books" on public.prayas_book_rally_books;
create policy "Prayas Book Rally admins manage books"
  on public.prayas_book_rally_books for all to authenticated
  using (public.can_manage_wing('prayas-book-rally'))
  with check (public.can_manage_wing('prayas-book-rally'));

drop policy if exists "Customers submit publication requests" on public.prayas_book_rally_publication_requests;
create policy "Customers submit publication requests"
  on public.prayas_book_rally_publication_requests for insert to authenticated
  with check (
    customer_id = (select auth.uid())
    and exists (
      select 1 from public.profiles p
      where p.id = (select auth.uid()) and p.active and p.role = 'customer'
    )
  );

drop policy if exists "Customers and admins read publication requests" on public.prayas_book_rally_publication_requests;
create policy "Customers and admins read publication requests"
  on public.prayas_book_rally_publication_requests for select to authenticated
  using (
    customer_id = (select auth.uid())
    or public.can_manage_wing('prayas-book-rally')
  );

drop policy if exists "Prayas Book Rally admins review publication requests" on public.prayas_book_rally_publication_requests;
create policy "Prayas Book Rally admins review publication requests"
  on public.prayas_book_rally_publication_requests for update to authenticated
  using (public.can_manage_wing('prayas-book-rally'))
  with check (public.can_manage_wing('prayas-book-rally'));

drop policy if exists "Customers and admins read Prayas Book Rally order items" on public.prayas_book_rally_order_items;
create policy "Customers and admins read Prayas Book Rally order items"
  on public.prayas_book_rally_order_items for select to authenticated
  using (
    exists (
      select 1 from public.ecommerce_orders o
      where o.id = order_id
        and (o.customer_id = (select auth.uid()) or public.can_manage_wing(o.wing_id))
    )
  );

drop policy if exists "Prayas Book Rally admins update orders" on public.ecommerce_orders;
create policy "Prayas Book Rally admins update orders"
  on public.ecommerce_orders for update to authenticated
  using (wing_id = 'prayas-book-rally' and public.can_manage_wing('prayas-book-rally'))
  with check (wing_id = 'prayas-book-rally' and public.can_manage_wing('prayas-book-rally'));

grant select, update on public.ecommerce_orders to authenticated;
grant all on public.prayas_book_rally_order_items to service_role;
grant select, update on public.ecommerce_orders to service_role;

drop policy if exists "Customers upload their own Prayas Book Rally manuscripts" on storage.objects;
create policy "Customers upload their own Prayas Book Rally manuscripts"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'prayas-book-rally-manuscripts'
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and exists (
      select 1 from public.profiles p
      where p.id = (select auth.uid()) and p.active and p.role = 'customer'
    )
  );

drop policy if exists "Customers read their own Prayas Book Rally manuscripts" on storage.objects;
create policy "Customers read their own Prayas Book Rally manuscripts"
  on storage.objects for select to authenticated
  using (
    bucket_id = 'prayas-book-rally-manuscripts'
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and exists (
      select 1 from public.profiles p
      where p.id = (select auth.uid()) and p.active and p.role = 'customer'
    )
  );

drop policy if exists "Customers delete their own Prayas Book Rally manuscripts" on storage.objects;
create policy "Customers delete their own Prayas Book Rally manuscripts"
  on storage.objects for delete to authenticated
  using (
    bucket_id = 'prayas-book-rally-manuscripts'
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and exists (
      select 1 from public.profiles p
      where p.id = (select auth.uid()) and p.active and p.role = 'customer'
    )
  );
