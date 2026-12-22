alter table public.profiles
  add column if not exists department_id uuid;

create table if not exists public.departments (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  code text not null unique,
  description text not null default '',
  administrator_name text not null,
  login_username text not null unique,
  auth_email text not null unique,
  user_id uuid not null unique references auth.users(id) on delete restrict,
  opening_balance numeric(14, 2) not null check (opening_balance >= 0),
  fund_source text,
  active boolean not null default true,
  created_by uuid not null references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.profiles
  drop constraint if exists profiles_department_id_fkey,
  add constraint profiles_department_id_fkey
    foreign key (department_id) references public.departments(id) on delete set null;

alter table public.profiles drop constraint if exists profiles_role_check;
alter table public.profiles
  add constraint profiles_role_check check (
    role in ('superadmin', 'school_admin', 'teacher', 'student', 'wing_admin', 'commerce_admin', 'customer', 'department_admin')
  );
alter table public.profiles drop constraint if exists profiles_department_admin_has_department;
alter table public.profiles
  add constraint profiles_department_admin_has_department
    check ((role = 'department_admin') = (department_id is not null));

create unique index if not exists profiles_department_admin_unique_idx
  on public.profiles (department_id)
  where role = 'department_admin';

create table if not exists public.department_ledger_entries (
  id uuid primary key default gen_random_uuid(),
  department_id uuid not null references public.departments(id) on delete restrict,
  entry_type text not null check (
    entry_type in ('opening_balance', 'allocation', 'expense', 'transfer_in', 'transfer_out')
  ),
  amount numeric(14, 2) not null check (amount >= 0),
  description text not null,
  category text,
  payment_method text check (
    payment_method is null or payment_method in ('cash', 'bank', 'upi', 'card')
  ),
  expense_date date,
  fund_source text,
  reference_type text,
  reference_id uuid,
  created_by uuid not null references auth.users(id),
  created_at timestamptz not null default now()
);

create unique index if not exists department_opening_ledger_entry_unique_idx
  on public.department_ledger_entries (department_id)
  where entry_type = 'opening_balance';
create index if not exists department_ledger_entries_department_created_idx
  on public.department_ledger_entries (department_id, created_at desc);

create table if not exists public.department_fund_requests (
  id uuid primary key default gen_random_uuid(),
  department_id uuid not null references public.departments(id) on delete restrict,
  amount numeric(14, 2) not null check (amount > 0),
  purpose text not null,
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  submitted_by uuid not null references auth.users(id),
  reviewed_by uuid references auth.users(id),
  reviewed_at timestamptz,
  review_note text,
  created_at timestamptz not null default now()
);
create index if not exists department_fund_requests_department_created_idx
  on public.department_fund_requests (department_id, created_at desc);

create table if not exists public.department_transfers (
  id uuid primary key default gen_random_uuid(),
  from_department_id uuid not null references public.departments(id) on delete restrict,
  to_department_id uuid not null references public.departments(id) on delete restrict,
  amount numeric(14, 2) not null check (amount > 0),
  purpose text not null,
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  submitted_by uuid not null references auth.users(id),
  reviewed_by uuid references auth.users(id),
  reviewed_at timestamptz,
  review_note text,
  created_at timestamptz not null default now(),
  constraint department_transfer_distinct_accounts check (from_department_id <> to_department_id)
);
create index if not exists department_transfers_from_created_idx
  on public.department_transfers (from_department_id, created_at desc);
create index if not exists department_transfers_to_created_idx
  on public.department_transfers (to_department_id, created_at desc);

alter table public.departments enable row level security;
alter table public.department_ledger_entries enable row level security;
alter table public.department_fund_requests enable row level security;
alter table public.department_transfers enable row level security;

revoke all on public.departments, public.department_ledger_entries,
  public.department_fund_requests, public.department_transfers from anon, authenticated;
grant select on public.departments, public.department_ledger_entries,
  public.department_fund_requests, public.department_transfers to authenticated;
grant all on public.departments, public.department_ledger_entries,
  public.department_fund_requests, public.department_transfers to service_role;

create or replace function public.current_profile_department_id()
returns uuid language sql stable security definer set search_path = ''
as $$
  select department_id
  from public.profiles
  where id = (select auth.uid()) and active and role = 'department_admin'
$$;

revoke all on function public.current_profile_department_id() from public, anon;
grant execute on function public.current_profile_department_id() to authenticated;

drop policy if exists "Superadmins and department admins read departments" on public.departments;
create policy "Superadmins and department admins read departments"
  on public.departments for select to authenticated
  using (
    public.current_profile_role() = 'superadmin'
    or id = public.current_profile_department_id()
  );

drop policy if exists "Superadmins and department admins read department ledger" on public.department_ledger_entries;
create policy "Superadmins and department admins read department ledger"
  on public.department_ledger_entries for select to authenticated
  using (
    public.current_profile_role() = 'superadmin'
    or department_id = public.current_profile_department_id()
  );

drop policy if exists "Superadmins and department admins read fund requests" on public.department_fund_requests;
create policy "Superadmins and department admins read fund requests"
  on public.department_fund_requests for select to authenticated
  using (
    public.current_profile_role() = 'superadmin'
    or department_id = public.current_profile_department_id()
  );

drop policy if exists "Superadmins and involved departments read transfers" on public.department_transfers;
create policy "Superadmins and involved departments read transfers"
  on public.department_transfers for select to authenticated
  using (
    public.current_profile_role() = 'superadmin'
    or from_department_id = public.current_profile_department_id()
    or to_department_id = public.current_profile_department_id()
  );

create or replace function public.create_department_account(
  p_actor_id uuid,
  p_user_id uuid,
  p_name text,
  p_code text,
  p_description text,
  p_administrator_name text,
  p_login_username text,
  p_auth_email text,
  p_opening_balance numeric,
  p_fund_source text,
  p_active boolean
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  new_department_id uuid;
begin
  if not exists (
    select 1 from public.profiles
    where id = p_actor_id and active and role = 'superadmin'
  ) then
    raise exception 'Only an active superadmin can create departments';
  end if;
  if p_opening_balance < 0 then
    raise exception 'Opening balance cannot be negative';
  end if;

  insert into public.departments (
    name, code, description, administrator_name, login_username, auth_email,
    user_id, opening_balance, fund_source, active, created_by
  ) values (
    trim(p_name), upper(trim(p_code)), coalesce(trim(p_description), ''),
    trim(p_administrator_name), lower(trim(p_login_username)), lower(trim(p_auth_email)),
    p_user_id, p_opening_balance, nullif(trim(p_fund_source), ''), p_active, p_actor_id
  )
  returning id into new_department_id;

  insert into public.profiles (id, role, department_id, active)
  values (p_user_id, 'department_admin', new_department_id, p_active);

  insert into public.department_ledger_entries (
    department_id, entry_type, amount, description, fund_source, created_by
  ) values (
    new_department_id, 'opening_balance', p_opening_balance,
    coalesce(nullif(trim(p_fund_source), ''), 'Opening balance'),
    nullif(trim(p_fund_source), ''), p_actor_id
  );

  return new_department_id;
end
$$;

create or replace function public.get_department_fund_balances(p_actor_id uuid)
returns table (department_id uuid, available_balance numeric)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not exists (
    select 1 from public.profiles
    where id = p_actor_id and active and role = 'superadmin'
  ) then
    raise exception 'Only an active superadmin can view all department balances';
  end if;

  return query
  select d.id,
    coalesce(sum(
      case
        when l.entry_type in ('opening_balance', 'allocation', 'transfer_in') then l.amount
        else -l.amount
      end
    ), 0)::numeric
  from public.departments d
  left join public.department_ledger_entries l on l.department_id = d.id
  group by d.id;
end
$$;

create or replace function public.update_department_account(
  p_actor_id uuid,
  p_department_id uuid,
  p_name text,
  p_code text,
  p_description text,
  p_administrator_name text,
  p_fund_source text,
  p_active boolean
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not exists (
    select 1 from public.profiles
    where id = p_actor_id and active and role = 'superadmin'
  ) then
    raise exception 'Only an active superadmin can update departments';
  end if;

  update public.departments
  set name = trim(p_name),
      code = upper(trim(p_code)),
      description = coalesce(trim(p_description), ''),
      administrator_name = trim(p_administrator_name),
      fund_source = nullif(trim(p_fund_source), ''),
      active = p_active,
      updated_at = now()
  where id = p_department_id;
  if not found then
    raise exception 'Department was not found';
  end if;

  update public.profiles
  set active = p_active
  where department_id = p_department_id and role = 'department_admin';
end
$$;

create or replace function public.allocate_department_funds(
  p_actor_id uuid,
  p_department_id uuid,
  p_amount numeric,
  p_description text,
  p_fund_source text
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  new_entry_id uuid;
begin
  if not exists (
    select 1 from public.profiles
    where id = p_actor_id and active and role = 'superadmin'
  ) then
    raise exception 'Only an active superadmin can allocate funds';
  end if;
  if p_amount <= 0 then
    raise exception 'Fund allocation must be greater than zero';
  end if;
  if nullif(trim(p_description), '') is null then
    raise exception 'Enter an allocation description';
  end if;

  perform 1 from public.departments where id = p_department_id and active for update;
  if not found then
    raise exception 'Active department was not found';
  end if;

  insert into public.department_ledger_entries (
    department_id, entry_type, amount, description, fund_source, created_by
  ) values (
    p_department_id, 'allocation', p_amount, trim(p_description),
    nullif(trim(p_fund_source), ''), p_actor_id
  )
  returning id into new_entry_id;
  return new_entry_id;
end
$$;

create or replace function public.submit_department_fund_request(
  p_actor_id uuid,
  p_amount numeric,
  p_purpose text
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  requester_department_id uuid;
  new_request_id uuid;
begin
  select department_id into requester_department_id
  from public.profiles
  where id = p_actor_id and active and role = 'department_admin';
  if requester_department_id is null then
    raise exception 'An active department administrator is required';
  end if;
  if p_amount <= 0 or nullif(trim(p_purpose), '') is null then
    raise exception 'Enter a positive amount and a purpose';
  end if;
  if not exists (
    select 1 from public.departments
    where id = requester_department_id and active
  ) then
    raise exception 'The department account is inactive';
  end if;

  insert into public.department_fund_requests (
    department_id, amount, purpose, submitted_by
  ) values (
    requester_department_id, p_amount, trim(p_purpose), p_actor_id
  )
  returning id into new_request_id;
  return new_request_id;
end
$$;

create or replace function public.review_department_fund_request(
  p_actor_id uuid,
  p_request_id uuid,
  p_decision text,
  p_review_note text
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  fund_request public.department_fund_requests%rowtype;
begin
  if not exists (
    select 1 from public.profiles
    where id = p_actor_id and active and role = 'superadmin'
  ) then
    raise exception 'Only an active superadmin can review fund requests';
  end if;
  if p_decision is null or p_decision not in ('approved', 'rejected') then
    raise exception 'Choose approved or rejected';
  end if;

  select * into fund_request
  from public.department_fund_requests
  where id = p_request_id
  for update;
  if not found or fund_request.status <> 'pending' then
    raise exception 'Pending fund request was not found';
  end if;

  if p_decision = 'approved' then
    perform 1 from public.departments
    where id = fund_request.department_id and active
    for update;
    if not found then
      raise exception 'The department account is inactive';
    end if;
    insert into public.department_ledger_entries (
      department_id, entry_type, amount, description, fund_source,
      reference_type, reference_id, created_by
    ) values (
      fund_request.department_id, 'allocation', fund_request.amount,
      fund_request.purpose, 'Approved fund request',
      'fund_request', fund_request.id, p_actor_id
    );
  end if;

  update public.department_fund_requests
  set status = p_decision,
      reviewed_by = p_actor_id,
      reviewed_at = now(),
      review_note = nullif(trim(p_review_note), '')
  where id = fund_request.id;
end
$$;

create or replace function public.record_department_expense(
  p_actor_id uuid,
  p_description text,
  p_category text,
  p_amount numeric,
  p_payment_method text,
  p_expense_date date
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  expense_department_id uuid;
  available_balance numeric;
  new_entry_id uuid;
begin
  select department_id into expense_department_id
  from public.profiles
  where id = p_actor_id and active and role = 'department_admin';
  if expense_department_id is null then
    raise exception 'An active department administrator is required';
  end if;
  if p_amount <= 0 or nullif(trim(p_description), '') is null or nullif(trim(p_category), '') is null then
    raise exception 'Enter a positive amount, description, and category';
  end if;
  if p_payment_method is null or p_payment_method not in ('cash', 'bank', 'upi', 'card') then
    raise exception 'Choose a supported payment method';
  end if;

  perform 1 from public.departments
  where id = expense_department_id and active
  for update;
  if not found then
    raise exception 'The department account is inactive';
  end if;

  select coalesce(sum(
    case
      when entry_type in ('opening_balance', 'allocation', 'transfer_in') then amount
      else -amount
    end
  ), 0) into available_balance
  from public.department_ledger_entries
  where department_id = expense_department_id;
  if available_balance < p_amount then
    raise exception 'Expense exceeds the available department balance';
  end if;

  insert into public.department_ledger_entries (
    department_id, entry_type, amount, description, category,
    payment_method, expense_date, created_by
  ) values (
    expense_department_id, 'expense', p_amount, trim(p_description), trim(p_category),
    p_payment_method, p_expense_date, p_actor_id
  )
  returning id into new_entry_id;
  return new_entry_id;
end
$$;

create or replace function public.submit_department_transfer(
  p_actor_id uuid,
  p_to_department_id uuid,
  p_amount numeric,
  p_purpose text
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  source_department_id uuid;
  new_transfer_id uuid;
begin
  select department_id into source_department_id
  from public.profiles
  where id = p_actor_id and active and role = 'department_admin';
  if source_department_id is null then
    raise exception 'An active department administrator is required';
  end if;
  if source_department_id = p_to_department_id then
    raise exception 'Choose a different destination department';
  end if;
  if p_amount <= 0 or nullif(trim(p_purpose), '') is null then
    raise exception 'Enter a positive amount and a purpose';
  end if;
  if not exists (
    select 1 from public.departments
    where id = source_department_id and active
  ) then
    raise exception 'The source department account is inactive';
  end if;
  if not exists (
    select 1 from public.departments
    where id = p_to_department_id and active
  ) then
    raise exception 'Choose an active destination department';
  end if;

  insert into public.department_transfers (
    from_department_id, to_department_id, amount, purpose, submitted_by
  ) values (
    source_department_id, p_to_department_id, p_amount, trim(p_purpose), p_actor_id
  )
  returning id into new_transfer_id;
  return new_transfer_id;
end
$$;

create or replace function public.review_department_transfer(
  p_actor_id uuid,
  p_transfer_id uuid,
  p_decision text,
  p_review_note text
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  transfer_request public.department_transfers%rowtype;
  available_balance numeric;
begin
  if not exists (
    select 1 from public.profiles
    where id = p_actor_id and active and role = 'superadmin'
  ) then
    raise exception 'Only an active superadmin can review transfers';
  end if;
  if p_decision is null or p_decision not in ('approved', 'rejected') then
    raise exception 'Choose approved or rejected';
  end if;

  select * into transfer_request
  from public.department_transfers
  where id = p_transfer_id
  for update;
  if not found or transfer_request.status <> 'pending' then
    raise exception 'Pending transfer was not found';
  end if;

  if p_decision = 'approved' then
    perform d.id
    from public.departments d
    where d.id in (transfer_request.from_department_id, transfer_request.to_department_id)
    order by d.id
    for update;
    if (
      select count(*) from public.departments d
      where d.id in (transfer_request.from_department_id, transfer_request.to_department_id)
        and d.active
    ) <> 2 then
      raise exception 'Both departments must be active to approve this transfer';
    end if;

    select coalesce(sum(
      case
        when entry_type in ('opening_balance', 'allocation', 'transfer_in') then amount
        else -amount
      end
    ), 0) into available_balance
    from public.department_ledger_entries
    where department_id = transfer_request.from_department_id;
    if available_balance < transfer_request.amount then
      raise exception 'Transfer exceeds the available department balance';
    end if;

    insert into public.department_ledger_entries (
      department_id, entry_type, amount, description, reference_type, reference_id, created_by
    ) values
      (
        transfer_request.from_department_id, 'transfer_out', transfer_request.amount,
        transfer_request.purpose, 'transfer', transfer_request.id, p_actor_id
      ),
      (
        transfer_request.to_department_id, 'transfer_in', transfer_request.amount,
        transfer_request.purpose, 'transfer', transfer_request.id, p_actor_id
      );
  end if;

  update public.department_transfers
  set status = p_decision,
      reviewed_by = p_actor_id,
      reviewed_at = now(),
      review_note = nullif(trim(p_review_note), '')
  where id = transfer_request.id;
end
$$;

revoke all on function public.create_department_account(uuid, uuid, text, text, text, text, text, text, numeric, text, boolean) from public, anon, authenticated;
revoke all on function public.get_department_fund_balances(uuid) from public, anon, authenticated;
revoke all on function public.update_department_account(uuid, uuid, text, text, text, text, text, boolean) from public, anon, authenticated;
revoke all on function public.allocate_department_funds(uuid, uuid, numeric, text, text) from public, anon, authenticated;
revoke all on function public.submit_department_fund_request(uuid, numeric, text) from public, anon, authenticated;
revoke all on function public.review_department_fund_request(uuid, uuid, text, text) from public, anon, authenticated;
revoke all on function public.record_department_expense(uuid, text, text, numeric, text, date) from public, anon, authenticated;
revoke all on function public.submit_department_transfer(uuid, uuid, numeric, text) from public, anon, authenticated;
revoke all on function public.review_department_transfer(uuid, uuid, text, text) from public, anon, authenticated;
grant execute on function public.create_department_account(uuid, uuid, text, text, text, text, text, text, numeric, text, boolean) to service_role;
grant execute on function public.get_department_fund_balances(uuid) to service_role;
grant execute on function public.update_department_account(uuid, uuid, text, text, text, text, text, boolean) to service_role;
grant execute on function public.allocate_department_funds(uuid, uuid, numeric, text, text) to service_role;
grant execute on function public.submit_department_fund_request(uuid, numeric, text) to service_role;
grant execute on function public.review_department_fund_request(uuid, uuid, text, text) to service_role;
grant execute on function public.record_department_expense(uuid, text, text, numeric, text, date) to service_role;
grant execute on function public.submit_department_transfer(uuid, uuid, numeric, text) to service_role;
grant execute on function public.review_department_transfer(uuid, uuid, text, text) to service_role;
