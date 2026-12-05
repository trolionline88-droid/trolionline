-- Applied to the existing TROLIONLINE Supabase project.
-- Adds coupon codes, validity windows, minimum order and order-level promo references.
alter table public.promos
  add column if not exists code text,
  add column if not exists minimum_order bigint not null default 0,
  add column if not exists max_discount bigint,
  add column if not exists starts_at timestamptz,
  add column if not exists ends_at timestamptz;

alter table public.orders
  add column if not exists promo_id uuid references public.promos(id) on delete set null,
  add column if not exists promo_code text;

create unique index if not exists promos_owner_code_unique
  on public.promos(owner_id, lower(code)) where code is not null;
create index if not exists promos_owner_active_idx
  on public.promos(owner_id, is_active, kind);

do $$
begin
  if not exists (select 1 from pg_constraint where conname='promos_discount_type_check' and conrelid='public.promos'::regclass) then
    alter table public.promos add constraint promos_discount_type_check check (discount_type in ('percent','fixed')) not valid;
  end if;
  if not exists (select 1 from pg_constraint where conname='promos_discount_value_check' and conrelid='public.promos'::regclass) then
    alter table public.promos add constraint promos_discount_value_check check (discount_value > 0 and (discount_type <> 'percent' or discount_value <= 100)) not valid;
  end if;
  if not exists (select 1 from pg_constraint where conname='promos_minimum_order_check' and conrelid='public.promos'::regclass) then
    alter table public.promos add constraint promos_minimum_order_check check (minimum_order >= 0) not valid;
  end if;
  if not exists (select 1 from pg_constraint where conname='promos_max_discount_check' and conrelid='public.promos'::regclass) then
    alter table public.promos add constraint promos_max_discount_check check (max_discount is null or max_discount > 0) not valid;
  end if;
  if not exists (select 1 from pg_constraint where conname='promos_dates_check' and conrelid='public.promos'::regclass) then
    alter table public.promos add constraint promos_dates_check check (starts_at is null or ends_at is null or ends_at > starts_at) not valid;
  end if;
end $$;

alter table public.promos validate constraint promos_discount_type_check;
alter table public.promos validate constraint promos_discount_value_check;
alter table public.promos validate constraint promos_minimum_order_check;
alter table public.promos validate constraint promos_max_discount_check;
alter table public.promos validate constraint promos_dates_check;

create index if not exists orders_promo_id_idx on public.orders(promo_id) where promo_id is not null;
