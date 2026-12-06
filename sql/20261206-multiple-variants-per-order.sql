begin;
alter table public.order_stock_reservations drop constraint if exists order_stock_reservations_order_id_product_id_key;
create unique index if not exists order_stock_reservations_order_product_variant_unique
 on public.order_stock_reservations(order_id,product_id,coalesce(variant_id,'00000000-0000-0000-0000-000000000000'::uuid));
commit;