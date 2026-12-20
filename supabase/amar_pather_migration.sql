-- Run after portal_migration.sql.

insert into public.wings (id, name, kind)
values ('amar-pathar', 'Amar Pather', 'commerce')
on conflict (id) do update set name = excluded.name, kind = excluded.kind;

create table if not exists public.amar_pather_products (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  slug text not null unique,
  description text not null default '',
  category text not null,
  price numeric(12,2) not null check (price > 0),
  compare_at_price numeric(12,2) check (compare_at_price is null or compare_at_price >= price),
  image_url text,
  stock_quantity integer not null default 0 check (stock_quantity >= 0),
  is_active boolean not null default true,
  is_featured boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.ecommerce_order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.ecommerce_orders(id) on delete cascade,
  product_id uuid references public.amar_pather_products(id) on delete set null,
  product_name text not null,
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
  add column if not exists payment_method text not null default 'cash_on_delivery',
  add column if not exists payment_reference text,
  add column if not exists updated_at timestamptz not null default now();

alter table public.ecommerce_orders
  drop constraint if exists ecommerce_orders_payment_method_check;
alter table public.ecommerce_orders
  add constraint ecommerce_orders_payment_method_check
  check (payment_method in ('cash_on_delivery', 'upi'));

create table if not exists public.amar_pather_settings (
  id integer primary key default 1 check (id = 1),
  upi_id text not null default '',
  support_phone text not null default '',
  updated_at timestamptz not null default now()
);

insert into public.amar_pather_settings (id) values (1)
on conflict (id) do nothing;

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

insert into public.amar_pather_products
  (name, slug, description, category, price, compare_at_price, stock_quantity, is_featured)
values
  ('Handwoven Assamese Gamusa', 'handwoven-assamese-gamusa',
   'A traditional cotton gamusa woven by skilled Assamese artisans.', 'Handloom', 450, 550, 18, true),
  ('Assam Orthodox Tea', 'assam-orthodox-tea',
   'A fragrant loose-leaf tea grown in the gardens of Assam.', 'Food & Tea', 320, null, 24, true),
  ('Joha Rice', 'joha-rice',
   'Aromatic indigenous rice from Assam, prized for its delicate fragrance.', 'Food & Tea', 280, null, 16, true),
  ('Bamboo Woven Basket', 'bamboo-woven-basket',
   'A lightweight, handwoven bamboo basket made using local craft techniques.', 'Handicrafts', 650, null, 8, false),
  ('Eri Silk Scarf', 'eri-silk-scarf',
   'A soft eri silk scarf, naturally textured and finished by hand.', 'Handloom', 1450, 1650, 6, true),
  ('Assamese Mustard Oil', 'assamese-mustard-oil',
   'Small-batch mustard oil with a bold, earthy aroma.', 'Food & Tea', 240, null, 20, false)
on conflict (slug) do nothing;

alter table public.amar_pather_products enable row level security;
alter table public.ecommerce_order_items enable row level security;
alter table public.amar_pather_settings enable row level security;

grant select on public.amar_pather_products to anon, authenticated;
grant insert, update, delete on public.amar_pather_products to authenticated;
grant select on public.ecommerce_order_items to authenticated;
grant select on public.amar_pather_settings to anon, authenticated;
grant all on public.amar_pather_products, public.ecommerce_order_items, public.amar_pather_settings to service_role;
grant select, update on public.ecommerce_orders to service_role;
grant update on public.amar_pather_settings to authenticated;

drop policy if exists "Public reads active Amar Pather products" on public.amar_pather_products;
create policy "Public reads active Amar Pather products"
  on public.amar_pather_products for select to anon, authenticated
  using (is_active);

drop policy if exists "Amar Pather admins manage products" on public.amar_pather_products;
create policy "Amar Pather admins manage products"
  on public.amar_pather_products for all to authenticated
  using (public.can_manage_wing('amar-pathar'))
  with check (public.can_manage_wing('amar-pathar'));

drop policy if exists "Customers and Amar Pather admins read order items" on public.ecommerce_order_items;
create policy "Customers and Amar Pather admins read order items"
  on public.ecommerce_order_items for select to authenticated
  using (
    exists (
      select 1 from public.ecommerce_orders o
      where o.id = order_id
        and (o.customer_id = (select auth.uid()) or public.can_manage_wing(o.wing_id))
    )
  );

drop policy if exists "Public reads Amar Pather settings" on public.amar_pather_settings;
create policy "Public reads Amar Pather settings"
  on public.amar_pather_settings for select to anon, authenticated using (id = 1);

drop policy if exists "Amar Pather admins update settings" on public.amar_pather_settings;
create policy "Amar Pather admins update settings"
  on public.amar_pather_settings for update to authenticated
  using (public.can_manage_wing('amar-pathar'))
  with check (public.can_manage_wing('amar-pathar'));

drop policy if exists "Amar Pather admins update orders" on public.ecommerce_orders;
create policy "Amar Pather admins update orders" on public.ecommerce_orders for update to authenticated
  using (wing_id = 'amar-pathar' and public.can_manage_wing('amar-pathar'))
  with check (wing_id = 'amar-pathar' and public.can_manage_wing('amar-pathar'));

create or replace function public.manage_amar_pather_cancelled_stock()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.wing_id = 'amar-pathar' and old.order_status = 'cancelled' and new.order_status <> 'cancelled' then
    raise exception 'Cancelled orders cannot be reopened.';
  end if;
  if new.wing_id = 'amar-pathar' and new.order_status = 'cancelled' and old.order_status <> 'cancelled' then
    update public.amar_pather_products p
      set stock_quantity = p.stock_quantity + i.quantity,
          updated_at = now()
      from public.ecommerce_order_items i
      where i.order_id = new.id and i.product_id = p.id;
  end if;
  return new;
end
$$;

drop trigger if exists restore_amar_pather_stock_on_cancel on public.ecommerce_orders;
create trigger restore_amar_pather_stock_on_cancel
  before update of order_status on public.ecommerce_orders
  for each row execute function public.manage_amar_pather_cancelled_stock();
revoke all on function public.manage_amar_pather_cancelled_stock() from public, anon, authenticated;

create or replace function public.place_amar_pather_order(
  p_lines jsonb,
  p_customer_name text,
  p_customer_phone text,
  p_delivery_address text,
  p_delivery_district text,
  p_delivery_postal_code text,
  p_payment_method text,
  p_payment_reference text default null
)
returns table (order_id uuid, order_number text, total_amount numeric)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_customer_id uuid := auth.uid();
  v_product record;
  v_order_id uuid := gen_random_uuid();
  v_order_number text := 'AP-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 10));
  v_total numeric(12,2) := 0;
  v_item record;
  v_product_count integer := 0;
begin
  if v_customer_id is null or not exists (
    select 1 from public.profiles p
    where p.id = v_customer_id and p.active and p.role = 'customer'
  ) then
    raise exception 'An active customer account is required to place an order.';
  end if;
  if jsonb_typeof(p_lines) <> 'array' or jsonb_array_length(p_lines) < 1 or jsonb_array_length(p_lines) > 30 then
    raise exception 'The cart must contain between 1 and 30 products.';
  end if;
  if p_payment_method not in ('cash_on_delivery', 'upi') then
    raise exception 'Choose a supported payment method.';
  end if;
  if length(trim(coalesce(p_customer_name, ''))) not between 2 and 120
    or length(trim(coalesce(p_customer_phone, ''))) not between 7 and 20
    or length(trim(coalesce(p_delivery_address, ''))) not between 5 and 500
    or length(trim(coalesce(p_delivery_district, ''))) not between 2 and 100
    or p_delivery_postal_code !~ '^[0-9]{6}$' then
    raise exception 'Enter valid contact and delivery details.';
  end if;
  if p_payment_reference is not null and length(trim(p_payment_reference)) > 100 then
    raise exception 'The payment reference is too long.';
  end if;

  for v_item in
    select item.product_id, sum(item.quantity)::integer as quantity
    from jsonb_to_recordset(p_lines) as item(product_id uuid, quantity integer)
    group by item.product_id
  loop
    if v_item.product_id is null or v_item.quantity < 1 or v_item.quantity > 20 then
      raise exception 'Cart quantities must be between 1 and 20.';
    end if;
    v_product_count := v_product_count + 1;
    select p.id, p.name, p.price, p.stock_quantity
      into v_product
      from public.amar_pather_products p
      where p.id = v_item.product_id and p.is_active
      for update;
    if not found then
      raise exception 'A product in the cart is no longer available.';
    end if;
    if v_product.stock_quantity < v_item.quantity then
      raise exception 'Not enough stock for %.', v_product.name;
    end if;
    v_total := v_total + v_product.price * v_item.quantity;
  end loop;
  if v_product_count = 0 then
    raise exception 'The cart contains no valid products.';
  end if;

  insert into public.ecommerce_orders (
    id, wing_id, customer_id, order_number, total_amount, payment_status, order_status,
    customer_name, customer_email, customer_phone, delivery_address, delivery_district,
    delivery_postal_code, payment_method, payment_reference
  ) values (
    v_order_id, 'amar-pathar', v_customer_id, v_order_number, v_total, 'pending', 'placed',
    trim(p_customer_name), auth.jwt() ->> 'email', trim(p_customer_phone),
    trim(p_delivery_address), trim(p_delivery_district), trim(p_delivery_postal_code),
    p_payment_method, nullif(trim(coalesce(p_payment_reference, '')), '')
  );

  for v_item in
    select item.product_id, sum(item.quantity)::integer as quantity
    from jsonb_to_recordset(p_lines) as item(product_id uuid, quantity integer)
    group by item.product_id
  loop
    select p.id, p.name, p.price into v_product
      from public.amar_pather_products p where p.id = v_item.product_id;
    update public.amar_pather_products
      set stock_quantity = stock_quantity - v_item.quantity, updated_at = now()
      where id = v_item.product_id;
    insert into public.ecommerce_order_items
      (order_id, product_id, product_name, quantity, unit_price, line_total)
    values
      (v_order_id, v_product.id, v_product.name, v_item.quantity, v_product.price, v_product.price * v_item.quantity);
  end loop;

  return query select v_order_id, v_order_number, v_total;
end
$$;

revoke all on function public.place_amar_pather_order(jsonb, text, text, text, text, text, text, text) from public, anon, authenticated;

create or replace function public.get_amar_pather_admin_summary()
returns jsonb
language sql
stable
security invoker
set search_path = ''
as $$
  select jsonb_build_object(
    'order_count', (
      select count(*) from public.ecommerce_orders o where o.wing_id = 'amar-pathar'
    ),
    'paid_order_count', (
      select count(*) from public.ecommerce_orders o
      where o.wing_id = 'amar-pathar'
        and o.payment_status = 'paid'
        and o.order_status <> 'cancelled'
    ),
    'paid_sales', coalesce((
      select sum(o.total_amount) from public.ecommerce_orders o
      where o.wing_id = 'amar-pathar'
        and o.payment_status = 'paid'
        and o.order_status <> 'cancelled'
    ), 0),
    'pending_payment_count', (
      select count(*) from public.ecommerce_orders o
      where o.wing_id = 'amar-pathar'
        and o.payment_status = 'pending'
        and o.order_status <> 'cancelled'
    ),
    'orders_by_status', coalesce((
      select jsonb_object_agg(s.order_status, s.order_count)
      from (
        select o.order_status, count(*) as order_count
        from public.ecommerce_orders o
        where o.wing_id = 'amar-pathar'
        group by o.order_status
      ) s
    ), '{}'::jsonb),
    'active_products', (
      select count(*) from public.amar_pather_products p where p.is_active
    ),
    'inventory_units', coalesce((
      select sum(p.stock_quantity) from public.amar_pather_products p where p.is_active
    ), 0),
    'low_stock_products', (
      select count(*) from public.amar_pather_products p
      where p.is_active and p.stock_quantity between 1 and 5
    ),
    'out_of_stock_products', (
      select count(*) from public.amar_pather_products p
      where p.is_active and p.stock_quantity = 0
    ),
    'sales_by_day', coalesce((
      select jsonb_agg(
        jsonb_build_object(
          'date', to_char(days.sale_day, 'YYYY-MM-DD'),
          'sales', coalesce(sales.total, 0)
        ) order by days.sale_day
      )
      from generate_series(current_date - 29, current_date, interval '1 day') as days(sale_day)
      left join (
        select o.created_at::date as sale_day, sum(o.total_amount) as total
        from public.ecommerce_orders o
        where o.wing_id = 'amar-pathar'
          and o.payment_status = 'paid'
          and o.order_status <> 'cancelled'
          and o.created_at >= current_date - 29
        group by o.created_at::date
      ) sales on sales.sale_day = days.sale_day::date
    ), '[]'::jsonb),
    'top_products', coalesce((
      select jsonb_agg(
        jsonb_build_object('name', p.product_name, 'quantity', p.quantity, 'sales', p.sales)
        order by p.quantity desc, p.sales desc
      )
      from (
        select i.product_name, sum(i.quantity) as quantity, sum(i.line_total) as sales
        from public.ecommerce_order_items i
        join public.ecommerce_orders o on o.id = i.order_id
        where o.wing_id = 'amar-pathar'
          and o.payment_status = 'paid'
          and o.order_status <> 'cancelled'
        group by i.product_name
        order by sum(i.quantity) desc, sum(i.line_total) desc
        limit 5
      ) p
    ), '[]'::jsonb)
  )
$$;

revoke all on function public.get_amar_pather_admin_summary() from public, anon, authenticated;
grant execute on function public.get_amar_pather_admin_summary() to service_role;
