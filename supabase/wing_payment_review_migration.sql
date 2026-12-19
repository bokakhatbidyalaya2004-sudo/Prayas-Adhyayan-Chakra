-- Run after portal_migration.sql and chitrakala_admissions_migration.sql.
-- Keeps payment review scoped while allowing program wing administrators.

create or replace function public.review_student_payment(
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

revoke all on function public.review_student_payment(uuid, text, text) from public, anon;
grant execute on function public.review_student_payment(uuid, text, text) to authenticated;
