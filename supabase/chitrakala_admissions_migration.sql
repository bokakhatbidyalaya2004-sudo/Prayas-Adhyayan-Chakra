-- Run after portal_migration.sql and admissions_migration.sql.
-- Adds wing-scoped admissions and student accounts without changing who may
-- create or edit fee structures (that remains superadmin-only).

grant select on public.wings to service_role;
grant all on public.admissions, public.admission_payments, public.payments,
  public.profiles, public.students, public.wing_enrollments to service_role;

alter table public.admissions
  alter column school_id drop not null,
  add column if not exists wing_id text references public.wings(id);
alter table public.admissions
  drop constraint if exists admissions_scope_check,
  add constraint admissions_scope_check check (num_nonnulls(school_id, wing_id) = 1);
create index if not exists admissions_wing_status_idx
  on public.admissions (wing_id, status, created_at desc);

alter table public.students
  alter column school_id drop not null,
  alter column class_section_id drop not null,
  add column if not exists wing_id text references public.wings(id),
  add column if not exists class_name text;
alter table public.students
  drop constraint if exists students_scope_check,
  add constraint students_scope_check check (
    (school_id is not null and wing_id is null and class_section_id is not null and class_name is null)
    or (school_id is null and wing_id is not null and class_section_id is null and class_name is not null)
  );
create index if not exists students_wing_status_idx on public.students (wing_id, status);
grant select (admission_id, date_of_birth, wing_id, class_name) on public.students to authenticated;

alter table public.admission_payments
  alter column school_id drop not null,
  add column if not exists wing_id text references public.wings(id);
alter table public.admission_payments
  drop constraint if exists admission_payments_scope_check,
  add constraint admission_payments_scope_check check (num_nonnulls(school_id, wing_id) = 1);

alter table public.payments
  alter column school_id drop not null,
  add column if not exists wing_id text references public.wings(id);
alter table public.payments
  drop constraint if exists payments_scope_check,
  add constraint payments_scope_check check (num_nonnulls(school_id, wing_id) = 1);
create index if not exists payments_wing_date_idx on public.payments (wing_id, payment_date);

create or replace function public.validate_student_payment()
returns trigger language plpgsql set search_path = ''
as $$
declare
  student_school text;
  student_wing text;
  invoice_amount numeric(12,2);
  invoice_student uuid;
  committed_amount numeric(12,2);
begin
  select school_id, wing_id into student_school, student_wing
    from public.students where id = new.student_id;
  if not found
    or new.school_id is distinct from student_school
    or new.wing_id is distinct from student_wing then
    raise exception 'Payment scope does not match the student account';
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
revoke all on function public.validate_student_payment() from public, anon, authenticated;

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
grant execute on function public.review_student_payment(uuid, text, text) to authenticated;

create or replace function public.can_manage_program_wing(p_wing_id text)
returns boolean language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1
    from public.profiles p
    join public.wings w on w.id = p_wing_id
    where p.id = (select auth.uid())
      and p.active
      and w.active
      and w.kind = 'program'
      and (p.role = 'superadmin' or (p.role = 'wing_admin' and p.wing_id = p_wing_id))
  )
$$;
revoke all on function public.can_manage_program_wing(text) from public, anon;
grant execute on function public.can_manage_program_wing(text) to authenticated;

drop policy if exists "Admins can read admissions in scope" on public.admissions;
create policy "Admins can read admissions in scope" on public.admissions for select to authenticated
  using (public.can_manage_school(school_id) or public.can_manage_program_wing(wing_id));
drop policy if exists "Admins can decide admissions in scope" on public.admissions;
create policy "Admins can decide admissions in scope" on public.admissions for update to authenticated
  using (public.can_manage_school(school_id) or public.can_manage_program_wing(wing_id))
  with check (public.can_manage_school(school_id) or public.can_manage_program_wing(wing_id));

drop policy if exists "Authorized users can view student roster" on public.students;
create policy "Authorized users can view student roster" on public.students for select to authenticated
  using (
    (user_id = (select auth.uid()) and status = 'active' and not public.current_profile_must_change_password())
    or (
      public.current_profile_role() in ('superadmin', 'school_admin', 'teacher')
      and public.can_view_school(school_id)
    )
    or public.can_manage_program_wing(wing_id)
  );

drop policy if exists "School admins read admission payments" on public.admission_payments;
create policy "School admins read admission payments" on public.admission_payments for select to authenticated
  using (public.can_manage_school(school_id) or public.can_manage_program_wing(wing_id));

drop policy if exists "Fee structures visible in scope" on public.fee_structures;
create policy "Fee structures visible in scope" on public.fee_structures for select to authenticated
  using (
    (school_id is not null and public.can_view_school(school_id))
    or (wing_id is not null and (
      public.can_manage_wing(wing_id)
      or (public.current_profile_role() = 'student' and public.current_profile_wing_id() = wing_id)
    ))
  );
drop policy if exists "Fee breakdown follows structure scope" on public.fee_breakdowns;
create policy "Fee breakdown follows structure scope" on public.fee_breakdowns for select to authenticated
  using (exists (
    select 1 from public.fee_structures f
    where f.id = fee_structure_id and (
      (f.school_id is not null and public.can_view_school(f.school_id))
      or (f.wing_id is not null and (
        public.can_manage_wing(f.wing_id)
        or (public.current_profile_role() = 'student' and public.current_profile_wing_id() = f.wing_id)
      ))
    )
  ));

drop policy if exists "Invoice scope read" on public.student_invoices;
create policy "Invoice scope read" on public.student_invoices for select to authenticated
  using (exists (
    select 1 from public.students s where s.id = student_id and (
      (s.user_id = (select auth.uid()) and not public.current_profile_must_change_password())
      or public.can_manage_school(s.school_id)
      or public.can_manage_program_wing(s.wing_id)
    )
  ));
drop policy if exists "School admins manage invoices" on public.student_invoices;
create policy "School admins manage invoices" on public.student_invoices for all to authenticated
  using (exists (
    select 1 from public.students s where s.id = student_id
      and (public.can_manage_school(s.school_id) or public.can_manage_program_wing(s.wing_id))
  ))
  with check (exists (
    select 1 from public.students s where s.id = student_id
      and (public.can_manage_school(s.school_id) or public.can_manage_program_wing(s.wing_id))
  ));

drop policy if exists "Payment scope read" on public.payments;
create policy "Payment scope read" on public.payments for select to authenticated
  using (
    (student_id = public.current_profile_student_id() and not public.current_profile_must_change_password())
    or public.can_manage_school(school_id)
    or public.can_manage_program_wing(wing_id)
  );
drop policy if exists "School admins review payments" on public.payments;
create policy "School admins review payments" on public.payments for update to authenticated
  using (public.can_manage_school(school_id) or public.can_manage_program_wing(wing_id))
  with check (
    (public.can_manage_school(school_id) or public.can_manage_program_wing(wing_id))
    and reviewed_by = (select auth.uid())
  );
