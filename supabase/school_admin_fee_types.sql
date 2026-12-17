alter table public.student_invoices
  add column if not exists fee_type text not null default 'other';

alter table public.student_invoices
  drop constraint if exists student_invoices_fee_type_check,
  add constraint student_invoices_fee_type_check
    check (fee_type in ('admission', 'monthly', 'yearly', 'exam', 'other'));

alter table public.fee_structures
  drop constraint if exists fee_structures_fee_type_check,
  add constraint fee_structures_fee_type_check
    check (fee_type in ('admission', 'monthly', 'yearly', 'exam', 'other'));

alter table public.payments
  drop constraint if exists payments_payment_type_check,
  add constraint payments_payment_type_check
    check (payment_type in ('admission', 'monthly', 'yearly', 'exam', 'other'));
