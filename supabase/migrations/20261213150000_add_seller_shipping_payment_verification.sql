alter table public.orders add column if not exists cod_fee bigint not null default 0;
alter table public.orders drop constraint if exists orders_cod_fee_nonnegative;
alter table public.orders add constraint orders_cod_fee_nonnegative check (cod_fee >= 0);
create table if not exists public.order_shipping_payment_submissions (
 id uuid primary key default gen_random_uuid(),
 order_id uuid not null references public.orders(id) on delete cascade,
 seller_id uuid not null references public.profiles(id) on delete cascade,
 amount bigint not null check (amount > 0),
 proof_path text not null,
 status text not null default 'pending' check (status in ('pending','verified','rejected')),
 note text,
 submitted_at timestamptz not null default now(),
 reviewed_at timestamptz,
 reviewed_by uuid references auth.users(id),
 review_note text,
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now()
);
create unique index if not exists order_shipping_payment_one_pending_idx on public.order_shipping_payment_submissions(order_id) where status='pending';
create index if not exists order_shipping_payment_order_idx on public.order_shipping_payment_submissions(order_id,submitted_at desc);
alter table public.order_shipping_payment_submissions enable row level security;
revoke all on public.order_shipping_payment_submissions from anon, authenticated;
grant all on public.order_shipping_payment_submissions to service_role;
comment on table public.order_shipping_payment_submissions is 'Seller-to-platform remittance proof for shipping, platform shipping fee, insurance and COD fee; separate from buyer order payment.';
comment on column public.orders.cod_fee is 'COD fee payable to platform when a COD service is supported; zero for non-COD services.';
