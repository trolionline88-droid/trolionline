alter table public.order_shipments
  add column if not exists cargo boolean not null default false;

comment on column public.order_shipments.cargo is
  'Whether this warehouse shipment uses the courier cargo service option.';
