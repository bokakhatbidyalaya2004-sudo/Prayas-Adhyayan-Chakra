-- Run after portal_migration.sql.

-- Admission fee lookup uses the service-role API route. Keep this grant
-- explicit for databases created by older migrations.
grant all on public.fee_structures, public.fee_breakdowns to service_role;
grant select on public.fee_structures, public.fee_breakdowns to anon, authenticated;
grant all on public.class_sections, public.students, public.admissions to service_role;
grant select on public.students to authenticated;

alter table public.admissions
  add column if not exists father_name text,
  add column if not exists mother_name text,
  add column if not exists gender text,
  add column if not exists aadhaar_encrypted text,
  add column if not exists aadhaar_last4 text,
  add column if not exists caste_category text,
  add column if not exists email text,
  add column if not exists address text,
  add column if not exists pin_code text,
  add column if not exists father_guardian_income numeric(12,2),
  add column if not exists mother_guardian_income numeric(12,2),
  add column if not exists transport_required boolean not null default false,
  add column if not exists hostel_required boolean not null default false,
  add column if not exists upload_session uuid,
  add column if not exists requested_stream text,
  add column if not exists class_x_details jsonb not null default '{}'::jsonb,
  add column if not exists stream_subjects text[] not null default '{}';

create unique index if not exists admissions_upload_session_uidx
  on public.admissions (upload_session)
  where upload_session is not null;

create table if not exists public.admission_documents (
  id uuid primary key default gen_random_uuid(),
  admission_id uuid not null references public.admissions(id) on delete cascade,
  document_type text not null check (
    document_type in (
      'birth_certificate',
      'aadhaar_card',
      'photograph',
      'class_x_marksheet',
      'class_x_pass_certificate',
      'payment_proof'
    )
  ),
  storage_path text not null unique,
  created_at timestamptz not null default now(),
  unique (admission_id, document_type)
);

create table if not exists public.admission_payments (
  id uuid primary key default gen_random_uuid(),
  admission_id uuid not null unique references public.admissions(id) on delete cascade,
  school_id text not null references public.schools(id),
  fee_structure_id uuid not null references public.fee_structures(id),
  payment_id uuid unique references public.payments(id),
  amount numeric(12,2) not null check (amount > 0),
  method text not null check (method in ('gpay', 'paytm', 'phonepe', 'razorpay', 'cash')),
  reference_number text,
  proof_path text,
  status text not null default 'pending' check (status in ('pending', 'approved', 'declined')),
  reviewed_by uuid references auth.users(id),
  reviewed_at timestamptz,
  review_note text,
  created_at timestamptz not null default now()
);

alter table public.admission_payments
  drop constraint if exists admission_payments_method_check,
  add constraint admission_payments_method_check
    check (method in ('gpay', 'paytm', 'phonepe', 'razorpay', 'cash'));

create table if not exists public.admission_submission_attempts (
  id bigint generated always as identity primary key,
  ip_hash text not null,
  attempted_at timestamptz not null default now()
);

create index if not exists admission_submission_attempts_ip_time_idx
  on public.admission_submission_attempts (ip_hash, attempted_at desc);

alter table public.admission_documents enable row level security;
alter table public.admission_payments enable row level security;
alter table public.admission_submission_attempts enable row level security;

grant select on public.admission_documents, public.admission_payments to authenticated;
revoke insert, update, delete on public.admission_documents, public.admission_payments from anon, authenticated;
revoke insert on public.admissions from anon, authenticated;
grant all on public.admission_documents, public.admission_payments to service_role;
grant insert, select, update, delete on public.admissions to service_role;
revoke all on public.admission_submission_attempts from public, anon, authenticated;
grant all on public.admission_submission_attempts to service_role;
drop policy if exists "Public can apply for admission" on public.admissions;

drop policy if exists "School admins read admission documents" on public.admission_documents;
create policy "School admins read admission documents"
  on public.admission_documents for select to authenticated
  using (
    exists (
      select 1 from public.admissions a
      where a.id = admission_id and public.can_manage_school(a.school_id)
    )
  );

drop policy if exists "School admins read admission payments" on public.admission_payments;
create policy "School admins read admission payments"
  on public.admission_payments for select to authenticated
  using (public.can_manage_school(school_id));

create or replace function public.consume_admission_submission_attempt(p_ip_hash text)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  attempt_count bigint;
begin
  delete from public.admission_submission_attempts
    where attempted_at < now() - interval '1 day';
  perform pg_advisory_xact_lock(hashtextextended('admission-ip:' || p_ip_hash, 0));
  select count(*) into attempt_count
    from public.admission_submission_attempts
    where ip_hash = p_ip_hash
      and attempted_at > now() - interval '15 minutes';
  if attempt_count >= 10 then
    return false;
  end if;
  insert into public.admission_submission_attempts(ip_hash) values (p_ip_hash);
  return true;
end
$$;

revoke all on function public.consume_admission_submission_attempt(text) from public, anon, authenticated;
grant execute on function public.consume_admission_submission_attempt(text) to service_role;

create or replace function public.review_admission_payment(
  p_payment_id uuid,
  p_decision text,
  p_review_note text default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  role_name text;
  school_scope text;
  payment_row public.admission_payments%rowtype;
  admission_school text;
  admission_status text;
  linked_student uuid;
  recorded_payment uuid;
begin
  select role, school_id into role_name, school_scope
    from public.profiles
    where id = (select auth.uid()) and active;
  if role_name is null or role_name not in ('superadmin', 'school_admin') then
    raise exception 'Not authorized to review admission payments';
  end if;
  if p_decision is null or p_decision not in ('approved', 'declined') then
    raise exception 'Decision must be approved or declined';
  end if;

  select * into payment_row
    from public.admission_payments
    where id = p_payment_id
    for update;
  if not found or payment_row.status <> 'pending' then
    raise exception 'Admission payment is not pending review';
  end if;

  select school_id, status into admission_school, admission_status
    from public.admissions
    where id = payment_row.admission_id;
  if not found or admission_school <> payment_row.school_id then
    raise exception 'Admission record was not found';
  end if;
  if role_name = 'school_admin' and payment_row.school_id <> school_scope then
    raise exception 'School scope denied';
  end if;

  if p_decision = 'approved' then
    if admission_status = 'declined' then
      raise exception 'A declined application cannot have its payment approved';
    end if;
    select id into linked_student
      from public.students
      where admission_id = payment_row.admission_id and school_id = payment_row.school_id;
    if admission_status = 'approved' and not found then
      raise exception 'Approved student account was not found';
    end if;

    if found then
      insert into public.payments (
        student_id, school_id, amount, payment_type, method, reference_number,
        status, payment_date, submitted_by, reviewed_by, reviewed_at, review_note
      )
      values (
        linked_student, payment_row.school_id, payment_row.amount, 'admission',
        case when payment_row.method = 'cash' then 'cash' else 'upi' end,
        payment_row.reference_number, 'approved', current_date,
        (select auth.uid()), (select auth.uid()), now(),
        nullif(trim(p_review_note), '')
      )
      returning id into recorded_payment;
    end if;

    update public.admission_payments
      set status = 'approved',
          payment_id = recorded_payment,
          reviewed_by = (select auth.uid()),
          reviewed_at = now(),
          review_note = nullif(trim(p_review_note), '')
      where id = payment_row.id;
  else
    update public.admission_payments
      set status = 'declined',
          reviewed_by = (select auth.uid()),
          reviewed_at = now(),
          review_note = nullif(trim(p_review_note), '')
      where id = payment_row.id;
  end if;
end
$$;

revoke all on function public.review_admission_payment(uuid, text, text) from public, anon;
grant execute on function public.review_admission_payment(uuid, text, text) to authenticated;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'admission-files',
  'admission-files',
  false,
  5242880,
  array['application/pdf', 'image/jpeg', 'image/png']
)
on conflict (id) do update
  set public = false,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "School admins read admission files" on storage.objects;
create policy "School admins read admission files"
  on storage.objects for select to authenticated
  using (
    bucket_id = 'admission-files'
    and exists (
      select 1
      from public.admission_documents d
      join public.admissions a on a.id = d.admission_id
      where d.storage_path = name
        and public.can_manage_school(a.school_id)
    )
  );
