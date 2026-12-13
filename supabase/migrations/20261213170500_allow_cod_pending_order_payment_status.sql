alter table public.orders drop constraint if exists orders_payment_status_check;
alter table public.orders add constraint orders_payment_status_check
  check (payment_status = any (array['awaiting_transfer','proof_submitted','verified','rejected','refunded','cod_pending']::text[]));
comment on column public.orders.payment_status is 'COD orders use cod_pending until delivery; it is not a claim that the buyer has prepaid.';
