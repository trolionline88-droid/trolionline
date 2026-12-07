-- One parent order can be fulfilled by multiple warehouse pickup addresses.
create table if not exists public.order_shipments (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  warehouse_id uuid not null references public.warehouses(id),
  courier text,
  service text,
  resi text,
  mengantar_order_id text,
  mengantar_batch_id text,
  request_state text not null default 'not_requested'
    check (request_state in ('not_requested','submitting','created','created_unpaid','failed')),
  shipping_cost bigint not null default 0 check (shipping_cost >= 0),
  weight_gram integer not null check (weight_gram > 0),
  quantity integer not null check (quantity > 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(order_id, warehouse_id)
);
create index if not exists order_shipments_order_id_idx on public.order_shipments(order_id);
create index if not exists order_shipments_warehouse_id_idx on public.order_shipments(warehouse_id);
alter table public.order_shipments enable row level security;
revoke all on table public.order_shipments from anon, authenticated;
grant select on table public.order_shipments to authenticated;
drop policy if exists "Sellers and admins can view order shipments" on public.order_shipments;
create policy "Sellers and admins can view order shipments"
on public.order_shipments for select
to authenticated
using (
  exists (
    select 1 from public.orders o
    where o.id = order_shipments.order_id
      and o.store_id = (select auth.uid())
  )
  or (select public.current_user_is_admin())
);

GRANT ALL PRIVILEGES ON TABLE public.order_shipments TO service_role;
