create index if not exists orders_promo_id_idx on public.orders(promo_id) where promo_id is not null;
