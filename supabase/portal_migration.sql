-- Run after schema.sql. All school and wing scopes use their stable slugs.

create table if not exists public.schools (
  id text primary key,
  name text not null,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

insert into public.schools (id, name) values
  ('bokakhat-jatiya-bidyalay', 'Bokakhat Jatiya Bidyalay'),
  ('mohuramukh-jatiya-bidyalay', 'Mohuramukh Jatiya Bidyalay'),
  ('brahmaputra-jatiya-bidyalay', 'Brahmaputra Jatiya Bidyalay')
on conflict (id) do update set name = excluded.name;

create table if not exists public.wings (
  id text primary key,
  name text not null,
  kind text not null check (kind in ('program', 'commerce')),
  active boolean not null default true,
  created_at timestamptz not null default now()
);

insert into public.wings (id, name, kind) values
  ('computer-education-center', 'Computer Education Center', 'program'),
  ('bokakhat-chitrakala-bidyalay', 'Bokakhat Chitrakala Bidyalay', 'program'),
  ('sangeet-kala-academy', 'Sangeet Kala Academy', 'program'),
  ('prayas-kabya-kanon', 'Prayas Kabya Kanon', 'program'),
  ('amar-pathar', 'Amar Pathar', 'commerce'),
  ('prayas-book-rally', 'Prayas Book Rally', 'commerce'),
  ('publications', 'Publications', 'commerce')
on conflict (id) do update set name = excluded.name, kind = excluded.kind;

alter table public.news
  add column if not exists wing_id text references public.wings(id);

alter table public.profiles
  add column if not exists wing_id text references public.wings(id),
  add column if not exists student_id uuid,
  add column if not exists staff_id uuid,
  add column if not exists must_change_password boolean not null default false,
  add column if not exists active boolean not null default true;

alter table public.profiles drop constraint if exists profiles_role_check;
alter table public.profiles
  add constraint profiles_role_check check (
    role in ('superadmin', 'school_admin', 'teacher', 'student', 'wing_admin', 'commerce_admin', 'customer', 'department_admin')
  );

create table if not exists public.class_sections (
  id uuid primary key default gen_random_uuid(),
  school_id text not null references public.schools(id),
  class_name text not null,
  section_name text not null,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  unique (school_id, class_name, section_name)
);

create table if not exists public.admissions (
  id uuid primary key default gen_random_uuid(),
  school_id text not null references public.schools(id),
  applicant_name text not null,
  date_of_birth date not null,
  phone text not null,
  guardian_name text not null,
  guardian_phone text not null,
  requested_class text not null,
  status text not null default 'pending' check (status in ('pending', 'approved', 'declined')),
  decision_note text,
  decided_by uuid references auth.users(id),
  decided_at timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists public.students (
  id uuid primary key default gen_random_uuid(),
  user_id uuid unique references auth.users(id) on delete set null,
  admission_id uuid unique references public.admissions(id),
  auth_email text unique,
  student_code text not null unique,
  full_name text not null,
  phone text not null,
  date_of_birth date not null,
  guardian_name text not null,
  guardian_phone text not null,
  school_id text not null references public.schools(id),
  class_section_id uuid not null references public.class_sections(id),
  roll_number text not null,
  admission_year integer not null default extract(year from now())::integer,
  status text not null default 'active' check (status in ('active', 'inactive', 'graduated', 'transferred')),
  created_at timestamptz not null default now(),
  unique (school_id, class_section_id, roll_number)
);

create table if not exists public.student_withdrawal_requests (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.students(id),
  school_id text not null references public.schools(id),
  reason text not null check (length(trim(reason)) between 1 and 2000),
  status text not null default 'pending' check (status in ('pending', 'approved', 'declined')),
  reviewed_by uuid references auth.users(id),
  reviewed_at timestamptz,
  created_at timestamptz not null default now()
);

create unique index if not exists student_withdrawal_requests_one_pending_per_student
  on public.student_withdrawal_requests (student_id)
  where status = 'pending';

alter table public.student_withdrawal_requests enable row level security;
grant select, insert on public.student_withdrawal_requests to authenticated;
revoke update, delete on public.student_withdrawal_requests from anon, authenticated;
grant all on public.student_withdrawal_requests to service_role;

alter table public.profiles
  drop constraint if exists profiles_student_id_fkey,
  add constraint profiles_student_id_fkey foreign key (student_id) references public.students(id) on delete set null;

create table if not exists public.staff (
  id uuid primary key default gen_random_uuid(),
  user_id uuid unique references auth.users(id) on delete set null,
  school_id text references public.schools(id),
  wing_id text references public.wings(id),
  full_name text not null,
  phone text not null,
  email text,
  designation text not null,
  employment_type text not null default 'staff' check (employment_type in ('teacher', 'staff')),
  approval_status text not null default 'approved' check (approval_status in ('pending', 'approved', 'declined')),
  active boolean not null default true,
  created_at timestamptz not null default now(),
  constraint staff_has_scope check (num_nonnulls(school_id, wing_id) = 1)
);

create table if not exists public.staff_compensation (
  id uuid primary key default gen_random_uuid(),
  staff_id uuid not null references public.staff(id) on delete cascade,
  monthly_salary numeric(12,2) not null check (monthly_salary >= 0),
  effective_from date not null default current_date,
  created_by uuid references auth.users(id),
  created_at timestamptz not null default now(),
  unique (staff_id, effective_from)
);

alter table public.profiles
  drop constraint if exists profiles_staff_id_fkey,
  add constraint profiles_staff_id_fkey foreign key (staff_id) references public.staff(id) on delete set null;

create table if not exists public.subjects (
  id uuid primary key default gen_random_uuid(),
  school_id text not null references public.schools(id),
  class_section_id uuid not null references public.class_sections(id),
  name text not null,
  created_at timestamptz not null default now(),
  unique (class_section_id, name)
);

create or replace function public.validate_subject_school()
returns trigger language plpgsql set search_path = ''
as $$
declare section_school text;
begin
  select school_id into section_school from public.class_sections where id = new.class_section_id;
  if not found or new.school_id <> section_school then
    raise exception 'Subject school must match its class section';
  end if;
  return new;
end
$$;
drop trigger if exists validate_subject_school_before_write on public.subjects;
create trigger validate_subject_school_before_write
  before insert or update on public.subjects
  for each row execute function public.validate_subject_school();
revoke all on function public.validate_subject_school() from public, anon, authenticated;

create table if not exists public.timetable_slots (
  id uuid primary key default gen_random_uuid(),
  school_id text not null references public.schools(id),
  class_section_id uuid not null references public.class_sections(id),
  subject_id uuid not null references public.subjects(id),
  teacher_id uuid not null references public.staff(id),
  weekday smallint not null check (weekday between 1 and 7),
  period_number smallint not null check (period_number between 1 and 12),
  starts_at time not null,
  ends_at time not null,
  room text,
  created_at timestamptz not null default now(),
  check (ends_at > starts_at),
  unique (class_section_id, weekday, period_number),
  unique (teacher_id, weekday, period_number)
);

create or replace function public.validate_timetable_scope()
returns trigger language plpgsql set search_path = ''
as $$
declare
  section_school text;
  subject_school text;
  teacher_school text;
begin
  select school_id into section_school from public.class_sections where id = new.class_section_id;
  select school_id into subject_school from public.subjects where id = new.subject_id;
  select school_id into teacher_school from public.staff
    where id = new.teacher_id
      and employment_type = 'teacher'
      and approval_status = 'approved'
      and active;
  if section_school is null or subject_school is null or teacher_school is null
      or new.school_id <> section_school
      or new.school_id <> subject_school
      or new.school_id <> teacher_school then
    raise exception 'Timetable class, subject, and approved teacher must belong to the selected school';
  end if;
  return new;
end
$$;
drop trigger if exists validate_timetable_scope_before_write on public.timetable_slots;
create trigger validate_timetable_scope_before_write
  before insert or update on public.timetable_slots
  for each row execute function public.validate_timetable_scope();
revoke all on function public.validate_timetable_scope() from public, anon, authenticated;

create table if not exists public.attendance (
  id uuid primary key default gen_random_uuid(),
  school_id text not null references public.schools(id),
  student_id uuid not null references public.students(id),
  timetable_slot_id uuid not null references public.timetable_slots(id),
  attendance_date date not null default current_date,
  status text not null check (status in ('present', 'absent', 'late', 'excused')),
  marked_by uuid not null references auth.users(id),
  created_at timestamptz not null default now(),
  unique (student_id, timetable_slot_id, attendance_date)
);

create table if not exists public.fee_structures (
  id uuid primary key default gen_random_uuid(),
  school_id text references public.schools(id),
  wing_id text references public.wings(id),
  class_name text,
  fee_name text not null,
  fee_type text not null check (fee_type in ('admission', 'monthly', 'yearly', 'exam', 'other')),
  amount numeric(12,2) not null check (amount >= 0),
  academic_year text not null,
  active boolean not null default true,
  created_by uuid references auth.users(id),
  created_at timestamptz not null default now(),
  constraint fee_structure_has_scope check (
    (school_id is not null and wing_id is null) or (school_id is null and wing_id is not null)
  )
);

alter table public.fee_structures
  add column if not exists annual_fee_amount numeric(12,2) check (annual_fee_amount >= 0);

create table if not exists public.fee_breakdowns (
  id uuid primary key default gen_random_uuid(),
  fee_structure_id uuid not null references public.fee_structures(id) on delete cascade,
  label text not null,
  amount numeric(12,2) not null check (amount >= 0),
  due_month smallint check (due_month between 1 and 12),
  due_day smallint check (due_day between 1 and 31),
  created_at timestamptz not null default now()
);

create table if not exists public.student_invoices (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.students(id),
  fee_structure_id uuid references public.fee_structures(id),
  description text not null,
  amount_due numeric(12,2) not null check (amount_due >= 0),
  late_fee_amount numeric(12,2) not null default 0 check (late_fee_amount >= 0),
  due_date date not null,
  status text not null default 'pending' check (status in ('pending', 'partial', 'paid', 'waived')),
  created_by uuid references auth.users(id),
  created_at timestamptz not null default now()
);

alter table public.student_invoices
  add column if not exists late_fee_amount numeric(12,2) not null default 0;
alter table public.student_invoices
  drop constraint if exists student_invoices_late_fee_amount_check,
  add constraint student_invoices_late_fee_amount_check check (late_fee_amount >= 0);

alter table public.student_invoices
  add column if not exists fee_type text not null default 'other';
alter table public.student_invoices
  drop constraint if exists student_invoices_fee_type_check,
  add constraint student_invoices_fee_type_check check (fee_type in ('admission', 'monthly', 'yearly', 'exam', 'other'));

update public.student_invoices
  set due_date = make_date(extract(year from due_date)::integer, extract(month from due_date)::integer, 5)
  where fee_type = 'monthly'
    and extract(day from due_date) <> 5;

update public.student_invoices
  set due_date = make_date(extract(year from due_date)::integer + 1, 3, 31)
  where fee_type = 'yearly'
    and extract(month from due_date) = 4
    and extract(day from due_date) = 1
    and description !~* 'installment';

create table if not exists public.payments (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.students(id),
  invoice_id uuid references public.student_invoices(id),
  school_id text not null references public.schools(id),
  amount numeric(12,2) not null check (amount > 0),
  payment_type text not null check (payment_type in ('admission', 'monthly', 'yearly', 'exam', 'other')),
  method text not null check (method in ('cash', 'bank', 'upi', 'card')),
  reference_number text,
  status text not null default 'pending' check (status in ('pending', 'approved', 'declined')),
  payment_date date not null default current_date,
  submitted_by uuid not null references auth.users(id),
  reviewed_by uuid references auth.users(id),
  reviewed_at timestamptz,
  review_note text,
  created_at timestamptz not null default now()
);

create or replace function public.validate_student_payment()
returns trigger language plpgsql set search_path = ''
as $$
declare
  student_school text;
  invoice_amount numeric(12,2);
  invoice_student uuid;
  committed_amount numeric(12,2);
begin
  select school_id into student_school from public.students where id = new.student_id;
  if not found or new.school_id <> student_school then
    raise exception 'Payment school does not match the student account';
  end if;
  if new.invoice_id is null then return new; end if;
  select amount_due + late_fee_amount, student_id into invoice_amount, invoice_student
    from public.student_invoices where id = new.invoice_id for update;
  if not found or invoice_student <> new.student_id then
    raise exception 'Invoice does not belong to this student';
  end if;
  select coalesce(sum(amount), 0) into committed_amount
    from public.payments
    where invoice_id = new.invoice_id and status in ('pending', 'approved');
  if new.amount > invoice_amount - committed_amount then
    raise exception 'Payment exceeds the remaining fee balance';
  end if;
  return new;
end
$$;
drop trigger if exists validate_student_payment_before_insert on public.payments;
create trigger validate_student_payment_before_insert
  before insert on public.payments
  for each row execute function public.validate_student_payment();
revoke all on function public.validate_student_payment() from public, anon, authenticated;

create table if not exists public.expenses (
  id uuid primary key default gen_random_uuid(),
  school_id text references public.schools(id),
  wing_id text references public.wings(id),
  description text not null,
  category text not null,
  amount numeric(12,2) not null check (amount > 0),
  method text not null check (method in ('cash', 'bank', 'upi', 'card')),
  expense_date date not null default current_date,
  receipt_url text,
  created_by uuid not null references auth.users(id),
  created_at timestamptz not null default now(),
  constraint expense_has_scope check (
    (school_id is not null and wing_id is null) or (school_id is null and wing_id is not null)
  )
);

create table if not exists public.school_notifications (
  id uuid primary key default gen_random_uuid(),
  school_id text not null references public.schools(id),
  title text not null,
  body text not null,
  link_url text,
  audience text not null default 'all' check (audience in ('all', 'students', 'teachers', 'parents')),
  published boolean not null default true,
  created_by uuid not null references auth.users(id),
  created_at timestamptz not null default now()
);

create table if not exists public.student_documents (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.students(id),
  document_type text not null check (document_type in ('admit_card', 'marksheet', 'other')),
  title text not null,
  storage_path text not null,
  created_by uuid references auth.users(id),
  created_at timestamptz not null default now()
);

create table if not exists public.ecommerce_orders (
  id uuid primary key default gen_random_uuid(),
  wing_id text not null references public.wings(id),
  customer_id uuid references auth.users(id),
  order_number text not null unique,
  total_amount numeric(12,2) not null check (total_amount >= 0),
  payment_status text not null default 'pending' check (payment_status in ('pending', 'paid', 'refunded')),
  order_status text not null default 'placed' check (order_status in ('placed', 'processing', 'shipped', 'complete', 'cancelled')),
  created_at timestamptz not null default now()
);

create table if not exists public.wing_enrollments (
  id uuid primary key default gen_random_uuid(),
  wing_id text not null references public.wings(id),
  student_id uuid not null references public.students(id),
  status text not null default 'active' check (status in ('active', 'inactive', 'completed')),
  joined_at date not null default current_date,
  unique (wing_id, student_id)
);

create or replace function public.create_customer_profile()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  if new.raw_user_meta_data ->> 'account_type' = 'customer' then
    insert into public.profiles (id, role, active)
    values (new.id, 'customer', true)
    on conflict (id) do nothing;
  end if;
  return new;
end
$$;
drop trigger if exists on_auth_user_created_customer_profile on auth.users;
create trigger on_auth_user_created_customer_profile
  after insert on auth.users
  for each row execute function public.create_customer_profile();
revoke all on function public.create_customer_profile() from public, anon, authenticated;

create table if not exists public.student_login_attempts (
  id bigint generated always as identity primary key,
  identifier_hash text not null,
  ip_hash text not null,
  attempted_at timestamptz not null default now()
);
create index if not exists student_login_attempts_lookup_idx
  on public.student_login_attempts (identifier_hash, ip_hash, attempted_at desc);
create index if not exists student_login_attempts_identifier_idx
  on public.student_login_attempts (identifier_hash, attempted_at desc);
create index if not exists student_login_attempts_ip_idx
  on public.student_login_attempts (ip_hash, attempted_at desc);
create index if not exists payments_school_date_idx on public.payments (school_id, payment_date);
create index if not exists invoices_student_status_idx on public.student_invoices (student_id, status, due_date);
create index if not exists attendance_class_date_idx on public.attendance (school_id, attendance_date);

create or replace function public.current_profile_role()
returns text language sql stable security definer set search_path = ''
as $$ select role from public.profiles where id = (select auth.uid()) and active $$;

create or replace function public.current_profile_school_id()
returns text language sql stable security definer set search_path = ''
as $$ select school_id from public.profiles where id = (select auth.uid()) $$;

create or replace function public.current_profile_wing_id()
returns text language sql stable security definer set search_path = ''
as $$ select wing_id from public.profiles where id = (select auth.uid()) $$;

create or replace function public.current_profile_student_id()
returns uuid language sql stable security definer set search_path = ''
as $$ select student_id from public.profiles where id = (select auth.uid()) and active $$;

create or replace function public.current_profile_staff_id()
returns uuid language sql stable security definer set search_path = ''
as $$ select staff_id from public.profiles where id = (select auth.uid()) and active $$;

create or replace function public.current_profile_must_change_password()
returns boolean language sql stable security definer set search_path = ''
as $$ select coalesce(must_change_password, true) from public.profiles where id = (select auth.uid()) and active $$;

create or replace function public.can_manage_school(p_school_id text)
returns boolean language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.profiles p
    where p.id = (select auth.uid()) and p.active
      and (p.role = 'superadmin' or (p.role = 'school_admin' and p.school_id = p_school_id))
  )
$$;

create or replace function public.can_view_school(p_school_id text)
returns boolean language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.profiles p
    where p.id = (select auth.uid()) and p.active
      and (
        p.role = 'superadmin'
        or (p.role in ('school_admin', 'teacher') and p.school_id = p_school_id)
        or (p.role = 'student' and p.school_id = p_school_id and not p.must_change_password)
      )
  )
$$;

create or replace function public.can_manage_wing(p_wing_id text)
returns boolean language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.profiles p
    where p.id = (select auth.uid()) and p.active
      and (p.role = 'superadmin' or (p.role in ('wing_admin', 'commerce_admin') and p.wing_id = p_wing_id))
  )
$$;

create or replace function public.get_wing_student_options(p_wing_id text)
returns table (student_id uuid, student_code text, full_name text)
language sql stable security definer set search_path = ''
as $$
  select s.id, s.student_code, s.full_name
  from public.students s
  where s.status = 'active'
    and exists (
      select 1
      from public.profiles p
      join public.wings w on w.id = p_wing_id
      where p.id = (select auth.uid())
        and p.active
        and w.active
        and w.kind = 'program'
        and (
          p.role = 'superadmin'
          or (p.role = 'wing_admin' and p.wing_id = p_wing_id)
        )
    )
  order by s.full_name;
$$;

create or replace function public.current_teacher_has_class(p_class_section_id uuid)
returns boolean language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1
    from public.profiles p
    join public.staff s on s.id = p.staff_id
    join public.class_sections cs on cs.id = p_class_section_id
    where p.id = (select auth.uid())
      and p.active
      and p.role = 'teacher'
      and s.approval_status = 'approved'
      and s.active
      and s.school_id = cs.school_id
  )
$$;

create or replace function public.consume_student_login_attempt(p_identifier_hash text, p_ip_hash text)
returns boolean language plpgsql security definer set search_path = ''
as $$
declare
  identifier_attempt_count bigint;
  ip_attempt_count bigint;
begin
  delete from public.student_login_attempts
    where attempted_at < now() - interval '1 day';
  perform pg_advisory_xact_lock(hashtextextended('identifier:' || p_identifier_hash, 0));
  perform pg_advisory_xact_lock(hashtextextended('ip:' || p_ip_hash, 0));
  select
    count(*) filter (where identifier_hash = p_identifier_hash),
    count(*) filter (where ip_hash = p_ip_hash)
    into identifier_attempt_count, ip_attempt_count
    from public.student_login_attempts
    where (identifier_hash = p_identifier_hash or ip_hash = p_ip_hash)
      and attempted_at > now() - interval '15 minutes';
  if identifier_attempt_count >= 5 or ip_attempt_count >= 50 then
    return false;
  end if;
  insert into public.student_login_attempts(identifier_hash, ip_hash) values (p_identifier_hash, p_ip_hash);
  return true;
end
$$;

create or replace function public.review_student_payment(
  p_payment_id uuid,
  p_decision text,
  p_review_note text default null
)
returns void language plpgsql security definer set search_path = ''
as $$
declare
  role_name text;
  school_scope text;
  wing_scope text;
  payment_row public.payments%rowtype;
  invoice_due numeric(12,2);
  approved_total numeric(12,2);
begin
  select role, school_id, wing_id into role_name, school_scope, wing_scope
    from public.profiles
    where id = (select auth.uid()) and active;
  if role_name is null or role_name not in ('superadmin', 'school_admin', 'wing_admin') then
    raise exception 'Not authorized to review student payments';
  end if;
  if p_decision is null or p_decision not in ('approved', 'declined') then
    raise exception 'Decision must be approved or declined';
  end if;

  select * into payment_row
    from public.payments
    where id = p_payment_id
    for update;
  if not found or payment_row.status <> 'pending' then
    raise exception 'Payment is not pending review';
  end if;
  if role_name = 'school_admin' and payment_row.school_id is distinct from school_scope then
    raise exception 'School scope denied';
  end if;
  if role_name = 'wing_admin' and payment_row.wing_id is distinct from wing_scope then
    raise exception 'Wing scope denied';
  end if;

  if p_decision = 'approved' and payment_row.invoice_id is not null then
    select amount_due + late_fee_amount into invoice_due
      from public.student_invoices
      where id = payment_row.invoice_id and student_id = payment_row.student_id
      for update;
    if not found then raise exception 'Fee invoice was not found for this student'; end if;
    select coalesce(sum(amount), 0) into approved_total
      from public.payments
      where invoice_id = payment_row.invoice_id and status = 'approved';
    if payment_row.amount > invoice_due - approved_total then
      raise exception 'Approved payments cannot exceed the remaining invoice balance';
    end if;
  end if;

  update public.payments
    set status = p_decision,
        reviewed_by = (select auth.uid()),
        reviewed_at = now(),
        review_note = nullif(trim(p_review_note), '')
    where id = payment_row.id;

  if p_decision = 'approved' and payment_row.invoice_id is not null then
    select coalesce(sum(amount), 0) into approved_total
      from public.payments
      where invoice_id = payment_row.invoice_id and status = 'approved';
    update public.student_invoices
      set status = case when approved_total >= invoice_due then 'paid' else 'partial' end
      where id = payment_row.invoice_id;
  end if;
end
$$;

create or replace function public.review_student_withdrawal_request(
  p_request_id uuid,
  p_decision text
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  role_name text;
  school_scope text;
  request_row public.student_withdrawal_requests%rowtype;
  linked_user uuid;
begin
  select role, school_id into role_name, school_scope
    from public.profiles
    where id = (select auth.uid()) and active;
  if role_name is null or role_name not in ('superadmin', 'school_admin') then
    raise exception 'Not authorized to review withdrawal requests';
  end if;
  if p_decision is null or p_decision not in ('approved', 'declined') then
    raise exception 'Decision must be approved or declined';
  end if;

  select * into request_row
    from public.student_withdrawal_requests
    where id = p_request_id
    for update;
  if not found or request_row.status <> 'pending' then
    raise exception 'Withdrawal request is not pending review';
  end if;
  if role_name = 'school_admin' and request_row.school_id <> school_scope then
    raise exception 'School scope denied';
  end if;

  select user_id into linked_user
    from public.students
    where id = request_row.student_id
      and school_id = request_row.school_id
    for update;
  if not found or linked_user is null then
    raise exception 'Student account was not found';
  end if;

  update public.student_withdrawal_requests
    set status = p_decision,
        reviewed_by = (select auth.uid()),
        reviewed_at = now()
    where id = request_row.id;

  if p_decision = 'approved' then
    update public.students
      set status = 'inactive'
      where id = request_row.student_id and status = 'active';
    if not found then
      raise exception 'Student record is not active';
    end if;
    update public.profiles
      set active = false
      where id = linked_user and role = 'student' and active;
    if not found then
      raise exception 'Active student profile was not found';
    end if;
  end if;
end
$$;

revoke all on function public.review_student_withdrawal_request(uuid, text) from public, anon;
grant execute on function public.review_student_withdrawal_request(uuid, text) to authenticated;

create or replace function public.get_management_summary(p_school_id text default null)
returns jsonb language plpgsql stable security definer set search_path = ''
as $$
declare
  role_name text;
  school_scope text;
  chosen_school text;
  output jsonb;
begin
  select role, school_id into role_name, school_scope
    from public.profiles where id = (select auth.uid()) and active;
  if role_name is null or role_name not in ('superadmin', 'school_admin', 'wing_admin', 'commerce_admin') then
    raise exception 'Not authorized';
  end if;
  if role_name = 'school_admin' then
    if p_school_id is not null and p_school_id <> school_scope then raise exception 'School scope denied'; end if;
    chosen_school := school_scope;
  elsif role_name = 'superadmin' then
    chosen_school := p_school_id;
  else
    raise exception 'School financial dashboard access denied';
  end if;

  select jsonb_build_object(
    'student_count', (select count(*) from public.students s where s.status = 'active' and (chosen_school is null or s.school_id = chosen_school)),
    'pending_fees', coalesce((select sum(greatest(i.amount_due + i.late_fee_amount - coalesce((select sum(p.amount) from public.payments p where p.invoice_id = i.id and p.status = 'approved'), 0), 0)) from public.student_invoices i join public.students s on s.id = i.student_id where i.status in ('pending', 'partial') and (chosen_school is null or s.school_id = chosen_school)), 0),
    'collections', jsonb_build_object(
      'day', coalesce((select sum(p.amount) from public.payments p where p.status = 'approved' and p.payment_date = current_date and (chosen_school is null or p.school_id = chosen_school)), 0),
      'week', coalesce((select sum(p.amount) from public.payments p where p.status = 'approved' and p.payment_date >= date_trunc('week', current_date)::date and (chosen_school is null or p.school_id = chosen_school)), 0),
      'month', coalesce((select sum(p.amount) from public.payments p where p.status = 'approved' and p.payment_date >= date_trunc('month', current_date)::date and (chosen_school is null or p.school_id = chosen_school)), 0),
      'year', coalesce((select sum(p.amount) from public.payments p where p.status = 'approved' and p.payment_date >= date_trunc('year', current_date)::date and (chosen_school is null or p.school_id = chosen_school)), 0),
      'cash', coalesce((select sum(p.amount) from public.payments p where p.status = 'approved' and p.method = 'cash' and (chosen_school is null or p.school_id = chosen_school)), 0),
      'bank', coalesce((select sum(p.amount) from public.payments p where p.status = 'approved' and p.method in ('bank', 'upi', 'card') and (chosen_school is null or p.school_id = chosen_school)), 0),
      'cash_by_period', jsonb_build_object(
        'day', coalesce((select sum(p.amount) from public.payments p where p.status = 'approved' and p.method = 'cash' and p.payment_date = current_date and (chosen_school is null or p.school_id = chosen_school)), 0),
        'week', coalesce((select sum(p.amount) from public.payments p where p.status = 'approved' and p.method = 'cash' and p.payment_date >= date_trunc('week', current_date)::date and (chosen_school is null or p.school_id = chosen_school)), 0),
        'month', coalesce((select sum(p.amount) from public.payments p where p.status = 'approved' and p.method = 'cash' and p.payment_date >= date_trunc('month', current_date)::date and (chosen_school is null or p.school_id = chosen_school)), 0),
        'year', coalesce((select sum(p.amount) from public.payments p where p.status = 'approved' and p.method = 'cash' and p.payment_date >= date_trunc('year', current_date)::date and (chosen_school is null or p.school_id = chosen_school)), 0)
      ),
      'bank_by_period', jsonb_build_object(
        'day', coalesce((select sum(p.amount) from public.payments p where p.status = 'approved' and p.method in ('bank', 'upi', 'card') and p.payment_date = current_date and (chosen_school is null or p.school_id = chosen_school)), 0),
        'week', coalesce((select sum(p.amount) from public.payments p where p.status = 'approved' and p.method in ('bank', 'upi', 'card') and p.payment_date >= date_trunc('week', current_date)::date and (chosen_school is null or p.school_id = chosen_school)), 0),
        'month', coalesce((select sum(p.amount) from public.payments p where p.status = 'approved' and p.method in ('bank', 'upi', 'card') and p.payment_date >= date_trunc('month', current_date)::date and (chosen_school is null or p.school_id = chosen_school)), 0),
        'year', coalesce((select sum(p.amount) from public.payments p where p.status = 'approved' and p.method in ('bank', 'upi', 'card') and p.payment_date >= date_trunc('year', current_date)::date and (chosen_school is null or p.school_id = chosen_school)), 0)
      )
    ),
    'expenses', jsonb_build_object(
      'day', coalesce((select sum(e.amount) from public.expenses e where e.expense_date = current_date and (chosen_school is null or e.school_id = chosen_school)), 0),
      'week', coalesce((select sum(e.amount) from public.expenses e where e.expense_date >= date_trunc('week', current_date)::date and (chosen_school is null or e.school_id = chosen_school)), 0),
      'month', coalesce((select sum(e.amount) from public.expenses e where e.expense_date >= date_trunc('month', current_date)::date and (chosen_school is null or e.school_id = chosen_school)), 0),
      'year', coalesce((select sum(e.amount) from public.expenses e where e.expense_date >= date_trunc('year', current_date)::date and (chosen_school is null or e.school_id = chosen_school)), 0)
    ),
    'net_cash', jsonb_build_object(
      'day', coalesce((select sum(p.amount) from public.payments p where p.status = 'approved' and p.method = 'cash' and p.payment_date = current_date and (chosen_school is null or p.school_id = chosen_school)), 0) - coalesce((select sum(e.amount) from public.expenses e where e.method = 'cash' and e.expense_date = current_date and (chosen_school is null or e.school_id = chosen_school)), 0),
      'week', coalesce((select sum(p.amount) from public.payments p where p.status = 'approved' and p.method = 'cash' and p.payment_date >= date_trunc('week', current_date)::date and (chosen_school is null or p.school_id = chosen_school)), 0) - coalesce((select sum(e.amount) from public.expenses e where e.method = 'cash' and e.expense_date >= date_trunc('week', current_date)::date and (chosen_school is null or e.school_id = chosen_school)), 0),
      'month', coalesce((select sum(p.amount) from public.payments p where p.status = 'approved' and p.method = 'cash' and p.payment_date >= date_trunc('month', current_date)::date and (chosen_school is null or p.school_id = chosen_school)), 0) - coalesce((select sum(e.amount) from public.expenses e where e.method = 'cash' and e.expense_date >= date_trunc('month', current_date)::date and (chosen_school is null or e.school_id = chosen_school)), 0),
      'year', coalesce((select sum(p.amount) from public.payments p where p.status = 'approved' and p.method = 'cash' and p.payment_date >= date_trunc('year', current_date)::date and (chosen_school is null or p.school_id = chosen_school)), 0) - coalesce((select sum(e.amount) from public.expenses e where e.method = 'cash' and e.expense_date >= date_trunc('year', current_date)::date and (chosen_school is null or e.school_id = chosen_school)), 0)
    ),
    'net_bank', jsonb_build_object(
      'day', coalesce((select sum(p.amount) from public.payments p where p.status = 'approved' and p.method in ('bank', 'upi', 'card') and p.payment_date = current_date and (chosen_school is null or p.school_id = chosen_school)), 0) - coalesce((select sum(e.amount) from public.expenses e where e.method in ('bank', 'upi', 'card') and e.expense_date = current_date and (chosen_school is null or e.school_id = chosen_school)), 0),
      'week', coalesce((select sum(p.amount) from public.payments p where p.status = 'approved' and p.method in ('bank', 'upi', 'card') and p.payment_date >= date_trunc('week', current_date)::date and (chosen_school is null or p.school_id = chosen_school)), 0) - coalesce((select sum(e.amount) from public.expenses e where e.method in ('bank', 'upi', 'card') and e.expense_date >= date_trunc('week', current_date)::date and (chosen_school is null or e.school_id = chosen_school)), 0),
      'month', coalesce((select sum(p.amount) from public.payments p where p.status = 'approved' and p.method in ('bank', 'upi', 'card') and p.payment_date >= date_trunc('month', current_date)::date and (chosen_school is null or p.school_id = chosen_school)), 0) - coalesce((select sum(e.amount) from public.expenses e where e.method in ('bank', 'upi', 'card') and e.expense_date >= date_trunc('month', current_date)::date and (chosen_school is null or e.school_id = chosen_school)), 0),
      'year', coalesce((select sum(p.amount) from public.payments p where p.status = 'approved' and p.method in ('bank', 'upi', 'card') and p.payment_date >= date_trunc('year', current_date)::date and (chosen_school is null or p.school_id = chosen_school)), 0) - coalesce((select sum(e.amount) from public.expenses e where e.method in ('bank', 'upi', 'card') and e.expense_date >= date_trunc('year', current_date)::date and (chosen_school is null or e.school_id = chosen_school)), 0)
    ),
    'school_breakdown', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'school_id', sc.id,
        'school_name', sc.name,
        'students', (select count(*) from public.students st where st.school_id = sc.id and st.status = 'active'),
        'pending_fees', coalesce((select sum(greatest(i.amount_due + i.late_fee_amount - coalesce((select sum(p.amount) from public.payments p where p.invoice_id = i.id and p.status = 'approved'), 0), 0)) from public.student_invoices i join public.students st on st.id = i.student_id where st.school_id = sc.id and i.status in ('pending', 'partial')), 0),
        'collections', jsonb_build_object(
          'day', p.col_day, 'week', p.col_week, 'month', p.col_month, 'year', p.col_year,
          'cash', jsonb_build_object('day', p.cash_day, 'week', p.cash_week, 'month', p.cash_month, 'year', p.cash_year),
          'bank', jsonb_build_object('day', p.bank_day, 'week', p.bank_week, 'month', p.bank_month, 'year', p.bank_year)
        ),
        'expenses', jsonb_build_object(
          'day', e.exp_day, 'week', e.exp_week, 'month', e.exp_month, 'year', e.exp_year,
          'cash', jsonb_build_object('day', e.cash_day, 'week', e.cash_week, 'month', e.cash_month, 'year', e.cash_year),
          'bank', jsonb_build_object('day', e.bank_day, 'week', e.bank_week, 'month', e.bank_month, 'year', e.bank_year)
        ),
        'net_cash', jsonb_build_object('day', p.cash_day - e.cash_day, 'week', p.cash_week - e.cash_week, 'month', p.cash_month - e.cash_month, 'year', p.cash_year - e.cash_year),
        'net_bank', jsonb_build_object('day', p.bank_day - e.bank_day, 'week', p.bank_week - e.bank_week, 'month', p.bank_month - e.bank_month, 'year', p.bank_year - e.bank_year)
      )), '[]'::jsonb)
      from public.schools sc
      cross join lateral (
        select
          coalesce(sum(amount) filter (where payment_date = current_date), 0) as col_day,
          coalesce(sum(amount) filter (where payment_date >= date_trunc('week', current_date)::date), 0) as col_week,
          coalesce(sum(amount) filter (where payment_date >= date_trunc('month', current_date)::date), 0) as col_month,
          coalesce(sum(amount) filter (where payment_date >= date_trunc('year', current_date)::date), 0) as col_year,
          coalesce(sum(amount) filter (where method = 'cash' and payment_date = current_date), 0) as cash_day,
          coalesce(sum(amount) filter (where method = 'cash' and payment_date >= date_trunc('week', current_date)::date), 0) as cash_week,
          coalesce(sum(amount) filter (where method = 'cash' and payment_date >= date_trunc('month', current_date)::date), 0) as cash_month,
          coalesce(sum(amount) filter (where method = 'cash' and payment_date >= date_trunc('year', current_date)::date), 0) as cash_year,
          coalesce(sum(amount) filter (where method in ('bank', 'upi', 'card') and payment_date = current_date), 0) as bank_day,
          coalesce(sum(amount) filter (where method in ('bank', 'upi', 'card') and payment_date >= date_trunc('week', current_date)::date), 0) as bank_week,
          coalesce(sum(amount) filter (where method in ('bank', 'upi', 'card') and payment_date >= date_trunc('month', current_date)::date), 0) as bank_month,
          coalesce(sum(amount) filter (where method in ('bank', 'upi', 'card') and payment_date >= date_trunc('year', current_date)::date), 0) as bank_year
        from public.payments where school_id = sc.id and status = 'approved'
      ) p
      cross join lateral (
        select
          coalesce(sum(amount) filter (where expense_date = current_date), 0) as exp_day,
          coalesce(sum(amount) filter (where expense_date >= date_trunc('week', current_date)::date), 0) as exp_week,
          coalesce(sum(amount) filter (where expense_date >= date_trunc('month', current_date)::date), 0) as exp_month,
          coalesce(sum(amount) filter (where expense_date >= date_trunc('year', current_date)::date), 0) as exp_year,
          coalesce(sum(amount) filter (where method = 'cash' and expense_date = current_date), 0) as cash_day,
          coalesce(sum(amount) filter (where method = 'cash' and expense_date >= date_trunc('week', current_date)::date), 0) as cash_week,
          coalesce(sum(amount) filter (where method = 'cash' and expense_date >= date_trunc('month', current_date)::date), 0) as cash_month,
          coalesce(sum(amount) filter (where method = 'cash' and expense_date >= date_trunc('year', current_date)::date), 0) as cash_year,
          coalesce(sum(amount) filter (where method in ('bank', 'upi', 'card') and expense_date = current_date), 0) as bank_day,
          coalesce(sum(amount) filter (where method in ('bank', 'upi', 'card') and expense_date >= date_trunc('week', current_date)::date), 0) as bank_week,
          coalesce(sum(amount) filter (where method in ('bank', 'upi', 'card') and expense_date >= date_trunc('month', current_date)::date), 0) as bank_month,
          coalesce(sum(amount) filter (where method in ('bank', 'upi', 'card') and expense_date >= date_trunc('year', current_date)::date), 0) as bank_year
        from public.expenses where school_id = sc.id
      ) e
      where chosen_school is null or sc.id = chosen_school
    ),
    'class_pending', (select coalesce(jsonb_agg(jsonb_build_object(
      'school_id', totals.school_id,
      'school_name', totals.school_name,
      'class_name', totals.class_name,
      'pending_amount', totals.pending_amount
    )), '[]'::jsonb) from (
      select st.school_id, sc.name as school_name, cs.class_name,
        sum(greatest(i.amount_due + i.late_fee_amount - coalesce((select sum(p.amount) from public.payments p where p.invoice_id = i.id and p.status = 'approved'), 0), 0)) as pending_amount
      from public.student_invoices i
      join public.students st on st.id = i.student_id
      join public.class_sections cs on cs.id = st.class_section_id
      join public.schools sc on sc.id = st.school_id
      where i.status in ('pending', 'partial')
        and (chosen_school is null or st.school_id = chosen_school)
      group by st.school_id, sc.name, cs.class_name
    ) totals),
    'wing_breakdown', (select coalesce(jsonb_agg(jsonb_build_object(
      'wing_id', w.id,
      'wing_name', w.name,
      'students', (select count(*) from public.wing_enrollments we where we.wing_id = w.id and we.status = 'active'),
      'orders', (select count(*) from public.ecommerce_orders o where o.wing_id = w.id),
      'sales', coalesce((select sum(o.total_amount) from public.ecommerce_orders o where o.wing_id = w.id and o.payment_status = 'paid'), 0),
      'expenses', coalesce((select sum(e.amount) from public.expenses e where e.wing_id = w.id), 0),
      'net_profit', coalesce((select sum(o.total_amount) from public.ecommerce_orders o where o.wing_id = w.id and o.payment_status = 'paid'), 0)
        - coalesce((select sum(e.amount) from public.expenses e where e.wing_id = w.id), 0)
    )), '[]'::jsonb) from public.wings w where w.active)
  ) into output;
  return output;
end
$$;

alter table public.schools enable row level security;
alter table public.wings enable row level security;
alter table public.class_sections enable row level security;
alter table public.admissions enable row level security;
alter table public.students enable row level security;
alter table public.staff enable row level security;
alter table public.staff_compensation enable row level security;
alter table public.subjects enable row level security;
alter table public.timetable_slots enable row level security;
alter table public.attendance enable row level security;
alter table public.fee_structures enable row level security;
alter table public.fee_breakdowns enable row level security;
alter table public.student_invoices enable row level security;
alter table public.payments enable row level security;
alter table public.expenses enable row level security;
alter table public.school_notifications enable row level security;
alter table public.student_documents enable row level security;
alter table public.ecommerce_orders enable row level security;
alter table public.wing_enrollments enable row level security;
alter table public.student_login_attempts enable row level security;

grant select on public.schools, public.wings to anon, authenticated;
grant select on public.school_notifications to anon;
grant select on public.schools to service_role;
grant select on public.class_sections, public.students, public.staff, public.staff_compensation, public.subjects, public.timetable_slots,
  public.attendance, public.fee_structures, public.fee_breakdowns, public.student_invoices,
  public.payments, public.expenses, public.school_notifications, public.student_documents,
  public.ecommerce_orders, public.wing_enrollments to authenticated;
grant insert, update, delete on public.class_sections, public.subjects, public.timetable_slots,
  public.attendance, public.fee_structures, public.fee_breakdowns, public.student_invoices,
  public.payments, public.expenses, public.school_notifications, public.ecommerce_orders to authenticated;
grant select, insert, update, delete on public.expenses to service_role;
grant insert, update, delete on public.staff to authenticated;
grant insert, update, delete on public.wing_enrollments to authenticated;
revoke update, delete on public.payments from authenticated;
grant insert, update on public.staff_compensation to authenticated;
grant all on public.profiles, public.schools, public.staff, public.staff_compensation to service_role;
grant all on public.fee_structures, public.fee_breakdowns to service_role;
grant all on public.class_sections, public.students, public.admissions to service_role;
grant all on public.student_invoices to service_role;
grant insert on public.admissions to anon, authenticated;
grant select on public.admissions to authenticated;
grant update on public.admissions to authenticated;
grant select (id, user_id, student_code, full_name, phone, guardian_name, guardian_phone,
  school_id, class_section_id, roll_number, admission_year, status, created_at)
  on public.students to authenticated;
grant update (must_change_password) on public.profiles to authenticated;
grant execute on function public.consume_student_login_attempt(text, text) to service_role;
grant execute on function public.get_management_summary(text) to authenticated;
grant execute on function public.review_student_payment(uuid, text, text) to authenticated;
grant execute on function public.can_manage_school(text) to authenticated;
grant execute on function public.can_view_school(text) to authenticated;
grant execute on function public.can_manage_wing(text) to authenticated;
grant execute on function public.get_wing_student_options(text) to authenticated;
grant execute on function public.current_teacher_has_class(uuid) to authenticated;
revoke all on function public.consume_student_login_attempt(text, text) from public, anon, authenticated;
grant execute on function public.consume_student_login_attempt(text, text) to service_role;

-- Re-running this migration must replace policies, not create duplicates.
drop policy if exists "Users can read their own profile" on public.profiles;
drop policy if exists "Student can finish initial password setup" on public.profiles;
drop policy if exists "Active schools are public" on public.schools;
drop policy if exists "Active wings are public" on public.wings;
drop policy if exists "Public can apply for admission" on public.admissions;
drop policy if exists "Admins can read admissions in scope" on public.admissions;
drop policy if exists "Admins can decide admissions in scope" on public.admissions;
drop policy if exists "Authorized users can view student roster" on public.students;
drop policy if exists "Scoped staff can be read" on public.staff;
drop policy if exists "School admins manage staff rows" on public.staff;
drop policy if exists "School admins read compensation" on public.staff_compensation;
drop policy if exists "Superadmins manage compensation" on public.staff_compensation;
drop policy if exists "School admins update own school compensation" on public.staff_compensation;
drop policy if exists "School admins edit own school compensation" on public.staff_compensation;
drop policy if exists "Class section scope read" on public.class_sections;
drop policy if exists "School admins manage class sections" on public.class_sections;
drop policy if exists "Subject scope read" on public.subjects;
drop policy if exists "School admins manage subjects" on public.subjects;
drop policy if exists "Timetable scope read" on public.timetable_slots;
drop policy if exists "School admins manage timetable" on public.timetable_slots;
drop policy if exists "Teacher and admins view attendance" on public.attendance;
drop policy if exists "Assigned teachers record attendance" on public.attendance;
drop policy if exists "School admins correct attendance" on public.attendance;
drop policy if exists "Assigned teachers correct own attendance" on public.attendance;
drop policy if exists "Fee structures visible in scope" on public.fee_structures;
drop policy if exists "Superadmins manage fee structures" on public.fee_structures;
drop policy if exists "Fee breakdown follows structure scope" on public.fee_breakdowns;
drop policy if exists "Superadmins manage fee breakdowns" on public.fee_breakdowns;
drop policy if exists "Invoice scope read" on public.student_invoices;
drop policy if exists "School admins manage invoices" on public.student_invoices;
drop policy if exists "Payment scope read" on public.payments;
drop policy if exists "Students submit payments" on public.payments;
drop policy if exists "School admins review payments" on public.payments;
drop policy if exists "Withdrawal request scope read" on public.student_withdrawal_requests;
drop policy if exists "Students submit withdrawal requests" on public.student_withdrawal_requests;
drop policy if exists "Expense scope read" on public.expenses;
drop policy if exists "Admins add expenses in scope" on public.expenses;
drop policy if exists "Admins update expenses in scope" on public.expenses;
drop policy if exists "Admins delete expenses in scope" on public.expenses;
drop policy if exists "School audience can read notifications" on public.school_notifications;
drop policy if exists "Public can read published school-wide notifications" on public.school_notifications;
drop policy if exists "School admins read notifications in scope" on public.school_notifications;
drop policy if exists "School admins create notifications" on public.school_notifications;
drop policy if exists "School admins update notifications" on public.school_notifications;
drop policy if exists "School admins delete notifications" on public.school_notifications;
drop policy if exists "Students and admins can read documents" on public.student_documents;
drop policy if exists "Admins manage student documents" on public.student_documents;
drop policy if exists "Customer or commerce admin reads orders" on public.ecommerce_orders;
drop policy if exists "Customers create orders" on public.ecommerce_orders;
drop policy if exists "Commerce admins manage orders" on public.ecommerce_orders;
drop policy if exists "Students and wing admins read wing enrollments" on public.wing_enrollments;
drop policy if exists "Wing admins manage wing enrollments" on public.wing_enrollments;
drop policy if exists "Published news is public" on public.news;
drop policy if exists "Admins can read unpublished news in scope" on public.news;
drop policy if exists "Admins can publish news in scope" on public.news;
drop policy if exists "Admins can update news in scope" on public.news;
drop policy if exists "Admins can delete news in scope" on public.news;
drop policy if exists "Scoped admins read news" on public.news;
drop policy if exists "Scoped admins publish news" on public.news;
drop policy if exists "Scoped admins update news" on public.news;
drop policy if exists "Scoped admins delete news" on public.news;
drop policy if exists "Students access own private documents" on storage.objects;
drop policy if exists "School admins upload student documents" on storage.objects;
drop policy if exists "School admins read student documents" on storage.objects;
drop policy if exists "School admins remove student documents" on storage.objects;

drop policy if exists "Users can read their own profile" on public.profiles;
create policy "Users can read their own profile"
  on public.profiles for select to authenticated using (id = (select auth.uid()));
drop policy if exists "Student can finish initial password setup" on public.profiles;
create policy "Student can finish initial password setup"
  on public.profiles for update to authenticated
  using (id = (select auth.uid()) and role = 'student' and must_change_password)
  with check (id = (select auth.uid()) and role = 'student' and not must_change_password);

create policy "Active schools are public" on public.schools for select to anon, authenticated using (active);
create policy "Active wings are public" on public.wings for select to anon, authenticated using (active);

create policy "Public can apply for admission" on public.admissions for insert to anon, authenticated with check (status = 'pending');
create policy "Admins can read admissions in scope" on public.admissions for select to authenticated using (public.can_manage_school(school_id));
create policy "Admins can decide admissions in scope" on public.admissions for update to authenticated
  using (public.can_manage_school(school_id)) with check (public.can_manage_school(school_id));

create policy "Authorized users can view student roster" on public.students for select to authenticated
  using (
    (user_id = (select auth.uid()) and status = 'active' and not public.current_profile_must_change_password())
    or (
      public.current_profile_role() in ('superadmin', 'school_admin', 'teacher')
      and public.can_view_school(school_id)
    )
  );

create policy "Withdrawal request scope read"
  on public.student_withdrawal_requests for select to authenticated
  using (
    student_id = (
      select p.student_id
      from public.profiles p
      where p.id = (select auth.uid())
    )
    or public.can_manage_school(school_id)
  );
create policy "Students submit withdrawal requests"
  on public.student_withdrawal_requests for insert to authenticated
  with check (
    student_id = public.current_profile_student_id()
    and school_id = public.current_profile_school_id()
    and status = 'pending'
    and not public.current_profile_must_change_password()
    and exists (
      select 1
      from public.students s
      where s.id = student_withdrawal_requests.student_id
        and s.school_id = student_withdrawal_requests.school_id
        and s.user_id = (select auth.uid())
        and s.status = 'active'
    )
  );

create policy "Scoped staff can be read" on public.staff for select to authenticated
  using (
    public.can_manage_school(school_id)
    or public.can_manage_wing(wing_id)
    or (user_id = (select auth.uid()) and public.current_profile_role() is not null)
  );
create policy "School admins manage staff rows" on public.staff for all to authenticated
  using (school_id is not null and public.can_manage_school(school_id))
  with check (school_id is not null and public.can_manage_school(school_id));
create policy "School admins read compensation" on public.staff_compensation for select to authenticated
  using (exists (select 1 from public.staff s where s.id = staff_id and public.can_manage_school(s.school_id)));
create policy "Superadmins manage compensation" on public.staff_compensation for all to authenticated
  using (public.current_profile_role() = 'superadmin') with check (public.current_profile_role() = 'superadmin');
create policy "School admins update own school compensation" on public.staff_compensation for insert to authenticated
  with check (exists (select 1 from public.staff s where s.id = staff_id and public.can_manage_school(s.school_id)));
create policy "School admins edit own school compensation" on public.staff_compensation for update to authenticated
  using (exists (select 1 from public.staff s where s.id = staff_id and public.can_manage_school(s.school_id)))
  with check (exists (select 1 from public.staff s where s.id = staff_id and public.can_manage_school(s.school_id)));

create policy "Class section scope read" on public.class_sections for select to authenticated
  using (public.can_view_school(school_id));
create policy "School admins manage class sections" on public.class_sections for all to authenticated
  using (public.can_manage_school(school_id)) with check (public.can_manage_school(school_id));

create policy "Subject scope read" on public.subjects for select to authenticated
  using (public.can_view_school(school_id));
create policy "School admins manage subjects" on public.subjects for all to authenticated
  using (public.can_manage_school(school_id)) with check (public.can_manage_school(school_id));

create policy "Timetable scope read" on public.timetable_slots for select to authenticated
  using (
    public.can_manage_school(school_id)
    or (
      public.can_view_school(school_id)
      and (
        (public.current_profile_role() = 'teacher' and teacher_id = public.current_profile_staff_id())
        or (
          public.current_profile_role() = 'student'
          and class_section_id = (
            select class_section_id from public.students where id = public.current_profile_student_id()
          )
        )
      )
    )
  );
create policy "School admins manage timetable" on public.timetable_slots for all to authenticated
  using (public.can_manage_school(school_id)) with check (public.can_manage_school(school_id));

create policy "Teacher and admins view attendance" on public.attendance for select to authenticated
  using (
    public.can_manage_school(school_id)
    or (student_id = public.current_profile_student_id() and not public.current_profile_must_change_password())
    or (public.current_profile_role() = 'teacher' and public.current_teacher_has_class(
      (select class_section_id from public.timetable_slots where id = timetable_slot_id)
    ))
  );
create policy "Assigned teachers record attendance" on public.attendance for insert to authenticated
  with check (
    marked_by = (select auth.uid())
    and public.current_profile_role() = 'teacher'
    and public.current_teacher_has_class(
      (select class_section_id from public.timetable_slots where id = timetable_slot_id)
    )
    and exists (select 1 from public.students s where s.id = attendance.student_id and s.school_id = attendance.school_id and s.class_section_id =
      (select class_section_id from public.timetable_slots where id = timetable_slot_id))
  );
create policy "School admins correct attendance" on public.attendance for update to authenticated
  using (public.can_manage_school(school_id)) with check (public.can_manage_school(school_id));
create policy "Assigned teachers correct own attendance" on public.attendance for update to authenticated
  using (marked_by = (select auth.uid()) and public.current_profile_role() = 'teacher'
    and public.current_teacher_has_class((select class_section_id from public.timetable_slots where id = timetable_slot_id)))
  with check (marked_by = (select auth.uid()) and public.current_teacher_has_class(
    (select class_section_id from public.timetable_slots where id = timetable_slot_id)
  ));

create policy "Fee structures visible in scope" on public.fee_structures for select to authenticated
  using (school_id is not null and public.can_view_school(school_id) or wing_id is not null and public.can_manage_wing(wing_id));
create policy "Superadmins manage fee structures" on public.fee_structures for all to authenticated
  using (public.current_profile_role() = 'superadmin') with check (public.current_profile_role() = 'superadmin');
create policy "Fee breakdown follows structure scope" on public.fee_breakdowns for select to authenticated
  using (exists (select 1 from public.fee_structures f where f.id = fee_structure_id and
    ((f.school_id is not null and public.can_view_school(f.school_id)) or (f.wing_id is not null and public.can_manage_wing(f.wing_id)))));
create policy "Superadmins manage fee breakdowns" on public.fee_breakdowns for all to authenticated
  using (public.current_profile_role() = 'superadmin') with check (public.current_profile_role() = 'superadmin');

create policy "Invoice scope read" on public.student_invoices for select to authenticated
  using (
    exists (select 1 from public.students s where s.id = student_id and
      ((s.user_id = (select auth.uid()) and not public.current_profile_must_change_password()) or public.can_manage_school(s.school_id)))
  );
create policy "School admins manage invoices" on public.student_invoices for all to authenticated
  using (exists (select 1 from public.students s where s.id = student_id and public.can_manage_school(s.school_id)))
  with check (exists (select 1 from public.students s where s.id = student_id and public.can_manage_school(s.school_id)));

create policy "Payment scope read" on public.payments for select to authenticated
  using (
    (student_id = public.current_profile_student_id() and not public.current_profile_must_change_password())
    or public.can_manage_school(school_id)
  );
create policy "Students submit payments" on public.payments for insert to authenticated
  with check (
    submitted_by = (select auth.uid())
    and student_id = public.current_profile_student_id()
    and status = 'pending'
    and not public.current_profile_must_change_password()
  );
create policy "School admins review payments" on public.payments for update to authenticated
  using (public.can_manage_school(school_id))
  with check (public.can_manage_school(school_id) and reviewed_by = (select auth.uid()));

create policy "Expense scope read" on public.expenses for select to authenticated
  using ((school_id is not null and public.can_manage_school(school_id)) or (wing_id is not null and public.can_manage_wing(wing_id)));
create policy "Admins add expenses in scope" on public.expenses for insert to authenticated
  with check (
    created_by = (select auth.uid())
    and ((school_id is not null and public.can_manage_school(school_id)) or (wing_id is not null and public.can_manage_wing(wing_id)))
  );
create policy "Admins update expenses in scope" on public.expenses for update to authenticated
  using ((school_id is not null and public.can_manage_school(school_id)) or (wing_id is not null and public.can_manage_wing(wing_id)))
  with check ((school_id is not null and public.can_manage_school(school_id)) or (wing_id is not null and public.can_manage_wing(wing_id)));
create policy "Admins delete expenses in scope" on public.expenses for delete to authenticated
  using ((school_id is not null and public.can_manage_school(school_id)) or (wing_id is not null and public.can_manage_wing(wing_id)));

create policy "School audience can read notifications" on public.school_notifications for select to authenticated
  using (published and public.can_view_school(school_id));
create policy "Public can read published school-wide notifications" on public.school_notifications for select to anon, authenticated
  using (published and audience = 'all');
create policy "School admins read notifications in scope" on public.school_notifications for select to authenticated
  using (public.can_manage_school(school_id));
create policy "School admins create notifications" on public.school_notifications for insert to authenticated
  with check (public.can_manage_school(school_id) and created_by = (select auth.uid()));
create policy "School admins update notifications" on public.school_notifications for update to authenticated
  using (public.can_manage_school(school_id)) with check (public.can_manage_school(school_id));
create policy "School admins delete notifications" on public.school_notifications for delete to authenticated
  using (public.can_manage_school(school_id));

create policy "Students and admins can read documents" on public.student_documents for select to authenticated
  using (
    (student_id = public.current_profile_student_id() and not public.current_profile_must_change_password())
    or exists (select 1 from public.students s where s.id = student_id and public.can_manage_school(s.school_id))
  );
create policy "Admins manage student documents" on public.student_documents for all to authenticated
  using (exists (select 1 from public.students s where s.id = student_id and public.can_manage_school(s.school_id)))
  with check (exists (select 1 from public.students s where s.id = student_id and public.can_manage_school(s.school_id)));

create policy "Customer or commerce admin reads orders" on public.ecommerce_orders for select to authenticated
  using (customer_id = (select auth.uid()) or public.can_manage_wing(wing_id));
create policy "Customers create orders" on public.ecommerce_orders for insert to authenticated
  with check (customer_id = (select auth.uid()) and payment_status = 'pending' and order_status = 'placed');
create policy "Commerce admins manage orders" on public.ecommerce_orders for update to authenticated
  using (public.can_manage_wing(wing_id)) with check (public.can_manage_wing(wing_id));
create policy "Students and wing admins read wing enrollments" on public.wing_enrollments for select to authenticated
  using (
    public.can_manage_wing(wing_id)
    or (student_id = public.current_profile_student_id() and not public.current_profile_must_change_password())
  );
create policy "Wing admins manage wing enrollments" on public.wing_enrollments for all to authenticated
  using (public.can_manage_wing(wing_id)) with check (public.can_manage_wing(wing_id));

drop policy if exists "Published news is public" on public.news;
drop policy if exists "Admins can read unpublished news in scope" on public.news;
drop policy if exists "Admins can publish news in scope" on public.news;
drop policy if exists "Admins can update news in scope" on public.news;
drop policy if exists "Admins can delete news in scope" on public.news;
create policy "Published news is public" on public.news for select to anon, authenticated using (published);
create policy "Scoped admins read news" on public.news for select to authenticated
  using (
    public.current_profile_role() = 'superadmin'
    or (school_id is not null and public.can_manage_school(school_id))
    or (wing_id is not null and public.can_manage_wing(wing_id))
  );
create policy "Scoped admins publish news" on public.news for insert to authenticated
  with check (
    created_by = (select auth.uid())
    and (
      public.current_profile_role() = 'superadmin'
      or (school_id is not null and wing_id is null and public.can_manage_school(school_id))
      or (wing_id is not null and school_id is null and public.can_manage_wing(wing_id))
    )
  );
create policy "Scoped admins update news" on public.news for update to authenticated
  using (public.current_profile_role() = 'superadmin' or (school_id is not null and public.can_manage_school(school_id)) or (wing_id is not null and public.can_manage_wing(wing_id)))
  with check (
    public.current_profile_role() = 'superadmin'
    or (school_id is not null and wing_id is null and public.can_manage_school(school_id))
    or (wing_id is not null and school_id is null and public.can_manage_wing(wing_id))
  );
create policy "Scoped admins delete news" on public.news for delete to authenticated
  using (public.current_profile_role() = 'superadmin' or (school_id is not null and public.can_manage_school(school_id)) or (wing_id is not null and public.can_manage_wing(wing_id)));

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('student-files', 'student-files', false, 10485760, array['application/pdf', 'image/jpeg', 'image/png'])
on conflict (id) do nothing;
create policy "Students access own private documents" on storage.objects for select to authenticated
  using (
    bucket_id = 'student-files'
    and (storage.foldername(name))[1] = public.current_profile_student_id()::text
    and not public.current_profile_must_change_password()
  );
create policy "School admins upload student documents" on storage.objects for insert to authenticated
  with check (
    bucket_id = 'student-files'
    and public.current_profile_role() in ('school_admin', 'superadmin')
    and exists (
      select 1 from public.students s
      where s.id::text = (storage.foldername(name))[1]
        and public.can_manage_school(s.school_id)
    )
  );
create policy "School admins read student documents" on storage.objects for select to authenticated
  using (
    bucket_id = 'student-files'
    and exists (
      select 1 from public.students s
      where s.id::text = (storage.foldername(name))[1]
        and public.can_manage_school(s.school_id)
    )
  );
create policy "School admins remove student documents" on storage.objects for delete to authenticated
  using (
    bucket_id = 'student-files'
    and exists (
      select 1 from public.students s
      where s.id::text = (storage.foldername(name))[1]
        and public.can_manage_school(s.school_id)
    )
  );

revoke all on function public.current_profile_role() from public, anon;
revoke all on function public.current_profile_school_id() from public, anon;
revoke all on function public.current_profile_wing_id() from public, anon;
revoke all on function public.current_profile_student_id() from public, anon;
revoke all on function public.current_profile_staff_id() from public, anon;
revoke all on function public.current_profile_must_change_password() from public, anon;
revoke all on function public.can_manage_school(text) from public, anon;
revoke all on function public.can_view_school(text) from public, anon;
revoke all on function public.can_manage_wing(text) from public, anon;
revoke all on function public.get_wing_student_options(text) from public, anon;
revoke all on function public.current_teacher_has_class(uuid) from public, anon;
revoke all on function public.get_management_summary(text) from public, anon;
revoke all on function public.review_student_payment(uuid, text, text) from public, anon;
grant execute on function public.current_profile_role() to authenticated;
grant execute on function public.current_profile_school_id() to authenticated;
grant execute on function public.current_profile_wing_id() to authenticated;
grant execute on function public.current_profile_student_id() to authenticated;
grant execute on function public.current_profile_staff_id() to authenticated;
grant execute on function public.current_profile_must_change_password() to authenticated;
grant execute on function public.get_management_summary(text) to authenticated;
grant execute on function public.review_student_payment(uuid, text, text) to authenticated;
