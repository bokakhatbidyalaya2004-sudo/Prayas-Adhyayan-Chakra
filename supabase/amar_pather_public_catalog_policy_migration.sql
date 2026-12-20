drop policy if exists "Public reads active Amar Pather products"
  on public.amar_pather_products;

create policy "Public reads active Amar Pather products"
  on public.amar_pather_products
  for select
  to anon, authenticated
  using (is_active);
