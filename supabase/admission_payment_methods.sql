alter table public.admission_payments
  drop constraint if exists admission_payments_method_check,
  add constraint admission_payments_method_check
    check (method in ('razorpay', 'cash'));
