alter table public.department_transfers
  add column if not exists fund_request_id uuid
    references public.department_fund_requests(id) on delete restrict,
  add column if not exists sent_at timestamptz,
  add column if not exists received_at timestamptz;

update public.department_transfers t
set status = 'completed',
    sent_at = coalesce(t.sent_at, t.reviewed_at, t.created_at),
    received_at = coalesce(t.received_at, t.reviewed_at, t.created_at)
where t.status = 'approved'
  and exists (
    select 1 from public.department_ledger_entries l
    where l.reference_type = 'transfer'
      and l.reference_id = t.id
      and l.entry_type = 'transfer_out'
  )
  and exists (
    select 1 from public.department_ledger_entries l
    where l.reference_type = 'transfer'
      and l.reference_id = t.id
      and l.entry_type = 'transfer_in'
  );

delete from public.department_ledger_entries l
using public.department_transfers t
where t.id = l.reference_id
  and t.status = 'sent'
  and l.reference_type = 'transfer'
  and l.entry_type = 'transfer_out';

alter table public.department_transfers
  drop constraint if exists department_transfers_status_check;
alter table public.department_transfers
  add constraint department_transfers_status_check
    check (status in ('pending', 'approved', 'sent', 'completed', 'rejected'));

create unique index if not exists department_transfers_fund_request_unique_idx
  on public.department_transfers (fund_request_id)
  where fund_request_id is not null;
create unique index if not exists department_transfer_out_ledger_unique_idx
  on public.department_ledger_entries (reference_id)
  where reference_type = 'transfer' and entry_type = 'transfer_out';
create unique index if not exists department_transfer_in_ledger_unique_idx
  on public.department_ledger_entries (reference_id)
  where reference_type = 'transfer' and entry_type = 'transfer_in';

create table if not exists public.department_expense_requests (
  id uuid primary key default gen_random_uuid(),
  department_id uuid not null references public.departments(id) on delete restrict,
  description text not null,
  category text not null,
  amount numeric(14, 2) not null check (amount > 0),
  payment_method text not null check (payment_method in ('cash', 'bank', 'upi', 'card')),
  expense_date date not null,
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  submitted_by uuid not null references auth.users(id),
  reviewed_by uuid references auth.users(id),
  reviewed_at timestamptz,
  review_note text,
  created_at timestamptz not null default now()
);
create index if not exists department_expense_requests_department_created_idx
  on public.department_expense_requests (department_id, created_at desc);
create index if not exists department_expense_requests_pending_created_idx
  on public.department_expense_requests (created_at, id)
  where status = 'pending';

alter table public.department_expense_requests enable row level security;
revoke all on public.department_expense_requests from anon, authenticated;
grant select on public.department_expense_requests to authenticated;
grant all on public.department_expense_requests to service_role;

drop policy if exists "Superadmins and department admins read expense requests"
  on public.department_expense_requests;
create policy "Superadmins and department admins read expense requests"
  on public.department_expense_requests for select to authenticated
  using (
    public.current_profile_role() = 'superadmin'
    or department_id = public.current_profile_department_id()
  );

drop function if exists public.review_department_fund_request(uuid, uuid, text, text);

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

create or replace function public.review_department_fund_request(
  p_actor_id uuid,
  p_request_id uuid,
  p_decision text,
  p_source_department_id uuid,
  p_review_note text
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  fund_request public.department_fund_requests%rowtype;
  available_balance numeric;
  new_transfer_id uuid;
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
    if p_source_department_id is null
       or p_source_department_id = fund_request.department_id then
      raise exception 'Choose another active department to fund this request';
    end if;

    perform d.id
    from public.departments d
    where d.id in (p_source_department_id, fund_request.department_id)
    order by d.id
    for update;
    if (
      select count(*) from public.departments d
      where d.id in (p_source_department_id, fund_request.department_id)
        and d.active
    ) <> 2 then
      raise exception 'Both departments must be active to approve this fund request';
    end if;

    select
      coalesce(sum(
        case
          when l.entry_type in ('opening_balance', 'allocation', 'transfer_in') then l.amount
          else -l.amount
        end
      ), 0)
    into available_balance
    from public.department_ledger_entries l
    where l.department_id = p_source_department_id;
    if available_balance < fund_request.amount then
      raise exception 'Fund order exceeds the source department available balance';
    end if;

    insert into public.department_transfers (
      from_department_id, to_department_id, amount, purpose, status,
      submitted_by, reviewed_by, reviewed_at, review_note, fund_request_id
    ) values (
      p_source_department_id, fund_request.department_id, fund_request.amount,
      fund_request.purpose, 'approved', fund_request.submitted_by, p_actor_id,
      now(), nullif(trim(p_review_note), ''), fund_request.id
    )
    returning id into new_transfer_id;
  end if;

  update public.department_fund_requests
  set status = p_decision,
      reviewed_by = p_actor_id,
      reviewed_at = now(),
      review_note = nullif(trim(p_review_note), '')
  where id = fund_request.id;

  return new_transfer_id;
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
  new_request_id uuid;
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
  if p_expense_date is null then
    raise exception 'Choose an expense date';
  end if;

  perform 1 from public.departments
  where id = expense_department_id and active
  for update;
  if not found then
    raise exception 'The department account is inactive';
  end if;

  insert into public.department_expense_requests (
    department_id, description, category, amount, payment_method,
    expense_date, submitted_by
  ) values (
    expense_department_id, trim(p_description), trim(p_category), p_amount,
    p_payment_method, p_expense_date, p_actor_id
  )
  returning id into new_request_id;
  return new_request_id;
end
$$;

create or replace function public.review_department_expense_request(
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
  expense_request public.department_expense_requests%rowtype;
  available_balance numeric;
begin
  if not exists (
    select 1 from public.profiles
    where id = p_actor_id and active and role = 'superadmin'
  ) then
    raise exception 'Only an active superadmin can review department expenses';
  end if;
  if p_decision is null or p_decision not in ('approved', 'rejected') then
    raise exception 'Choose approved or rejected';
  end if;

  select * into expense_request
  from public.department_expense_requests
  where id = p_request_id
  for update;
  if not found or expense_request.status <> 'pending' then
    raise exception 'Pending department expense was not found';
  end if;

  if p_decision = 'approved' then
    perform 1 from public.departments
    where id = expense_request.department_id and active
    for update;
    if not found then
      raise exception 'The department account is inactive';
    end if;

    select
      coalesce(sum(
        case
          when l.entry_type in ('opening_balance', 'allocation', 'transfer_in') then l.amount
          else -l.amount
        end
      ), 0)
    into available_balance
    from public.department_ledger_entries l
    where l.department_id = expense_request.department_id;
    if available_balance < expense_request.amount then
      raise exception 'Expense exceeds the available department balance';
    end if;

    insert into public.department_ledger_entries (
      department_id, entry_type, amount, description, category,
      payment_method, expense_date, reference_type, reference_id, created_by
    ) values (
      expense_request.department_id, 'expense', expense_request.amount,
      expense_request.description, expense_request.category,
      expense_request.payment_method, expense_request.expense_date,
      'expense_request', expense_request.id, p_actor_id
    );
  end if;

  update public.department_expense_requests
  set status = p_decision,
      reviewed_by = p_actor_id,
      reviewed_at = now(),
      review_note = nullif(trim(p_review_note), '')
  where id = expense_request.id;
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
  where id = p_transfer_id and fund_request_id is null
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

    select
      coalesce(sum(
        case
          when l.entry_type in ('opening_balance', 'allocation', 'transfer_in') then l.amount
          else -l.amount
        end
      ), 0)
    into available_balance
    from public.department_ledger_entries l
    where l.department_id = transfer_request.from_department_id;
    if available_balance < transfer_request.amount then
      raise exception 'Transfer exceeds the available department balance';
    end if;
  end if;

  update public.department_transfers
  set status = p_decision,
      reviewed_by = p_actor_id,
      reviewed_at = now(),
      review_note = nullif(trim(p_review_note), '')
  where id = transfer_request.id;
end
$$;

create or replace function public.send_department_transfer(
  p_actor_id uuid,
  p_transfer_id uuid
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  transfer_request public.department_transfers%rowtype;
  sender_department_id uuid;
  available_balance numeric;
begin
  select department_id into sender_department_id
  from public.profiles
  where id = p_actor_id and active and role = 'department_admin';
  if sender_department_id is null then
    raise exception 'An active department administrator is required';
  end if;

  select * into transfer_request
  from public.department_transfers
  where id = p_transfer_id
  for update;
  if not found or transfer_request.status <> 'approved' then
    raise exception 'Approved transfer order was not found';
  end if;
  if transfer_request.from_department_id <> sender_department_id then
    raise exception 'Only the ordered department can send these funds';
  end if;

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
    raise exception 'Both departments must be active to send this transfer';
  end if;

  select
    coalesce(sum(
      case
        when l.entry_type in ('opening_balance', 'allocation', 'transfer_in') then l.amount
        else -l.amount
      end
    ), 0)
  into available_balance
  from public.department_ledger_entries l
  where l.department_id = transfer_request.from_department_id;
  if available_balance < transfer_request.amount then
    raise exception 'Transfer exceeds the available department balance';
  end if;

  update public.department_transfers
  set status = 'sent', sent_at = now()
  where id = transfer_request.id;
end
$$;

create or replace function public.receive_department_transfer(
  p_actor_id uuid,
  p_transfer_id uuid
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  transfer_request public.department_transfers%rowtype;
  recipient_department_id uuid;
  available_balance numeric;
begin
  select department_id into recipient_department_id
  from public.profiles
  where id = p_actor_id and active and role = 'department_admin';
  if recipient_department_id is null then
    raise exception 'An active department administrator is required';
  end if;

  select * into transfer_request
  from public.department_transfers
  where id = p_transfer_id
  for update;
  if not found or transfer_request.status <> 'sent' then
    raise exception 'Sent transfer was not found';
  end if;
  if transfer_request.to_department_id <> recipient_department_id then
    raise exception 'Only the requested department can confirm receipt';
  end if;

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
    raise exception 'Both departments must be active to complete this transfer';
  end if;

  select coalesce(sum(
    case
      when l.entry_type in ('opening_balance', 'allocation', 'transfer_in') then l.amount
      else -l.amount
    end
  ), 0)
  into available_balance
  from public.department_ledger_entries l
  where l.department_id = transfer_request.from_department_id;
  if available_balance < transfer_request.amount then
    raise exception 'Transfer exceeds the sending department available balance';
  end if;

  insert into public.department_ledger_entries (
    department_id, entry_type, amount, description,
    reference_type, reference_id, created_by
  ) values
    (
      transfer_request.from_department_id, 'transfer_out', transfer_request.amount,
      transfer_request.purpose, 'transfer', transfer_request.id, p_actor_id
    ),
    (
      transfer_request.to_department_id, 'transfer_in', transfer_request.amount,
      transfer_request.purpose, 'transfer', transfer_request.id, p_actor_id
    );

  update public.department_transfers
  set status = 'completed', received_at = now()
  where id = transfer_request.id;
end
$$;

revoke all on function public.get_department_fund_balances(uuid) from public, anon, authenticated;
revoke all on function public.review_department_fund_request(uuid, uuid, text, uuid, text) from public, anon, authenticated;
revoke all on function public.record_department_expense(uuid, text, text, numeric, text, date) from public, anon, authenticated;
revoke all on function public.review_department_expense_request(uuid, uuid, text, text) from public, anon, authenticated;
revoke all on function public.review_department_transfer(uuid, uuid, text, text) from public, anon, authenticated;
revoke all on function public.send_department_transfer(uuid, uuid) from public, anon, authenticated;
revoke all on function public.receive_department_transfer(uuid, uuid) from public, anon, authenticated;
grant execute on function public.get_department_fund_balances(uuid) to service_role;
grant execute on function public.review_department_fund_request(uuid, uuid, text, uuid, text) to service_role;
grant execute on function public.record_department_expense(uuid, text, text, numeric, text, date) to service_role;
grant execute on function public.review_department_expense_request(uuid, uuid, text, text) to service_role;
grant execute on function public.review_department_transfer(uuid, uuid, text, text) to service_role;
grant execute on function public.send_department_transfer(uuid, uuid) to service_role;
grant execute on function public.receive_department_transfer(uuid, uuid) to service_role;
