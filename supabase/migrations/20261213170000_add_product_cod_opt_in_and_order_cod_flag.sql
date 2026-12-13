alter table public.products add column if not exists allow_cod boolean not null default false;
alter table public.orders add column if not exists is_cod boolean not null default false;
comment on column public.products.allow_cod is 'Seller opt-in for cash-on-delivery checkout; disabled by default for existing products.';
comment on column public.orders.is_cod is 'Buyer selected COD at checkout; shipment provider receives COD amount only for eligible services.';
