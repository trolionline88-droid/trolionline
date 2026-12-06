alter table public.dropship_orders add column if not exists seller_sale_price bigint not null default 0, add column if not exists estimated_profit bigint not null default 0;
do $$ begin if not exists(select 1 from pg_constraint where conrelid='public.dropship_orders'::regclass and conname='dropship_orders_financial_values_nonnegative') then alter table public.dropship_orders add constraint dropship_orders_financial_values_nonnegative check(seller_sale_price>=0 and estimated_profit>=0); end if; end $$;
alter table public.products add column if not exists source_dropship_product_id uuid references public.dropship_products(id) on delete set null;
create unique index if not exists products_owner_dropship_source_unique on public.products(owner_id,source_dropship_product_id) where source_dropship_product_id is not null;
create index if not exists dropship_orders_seller_created_idx on public.dropship_orders(seller_id,created_at desc);
create or replace function private.calculate_dropship_order_financials() returns trigger language plpgsql security definer set search_path='' as $$
declare v_supplier_price bigint;v_stock integer;v_active boolean;v_fee bigint;
begin
 if new.dropship_product_id is null then return new; end if;
 if new.qty is null or new.qty<1 then raise exception 'Jumlah pesanan tidak valid.'; end if;
 select supplier_price,stock,is_active into v_supplier_price,v_stock,v_active from public.dropship_products where id=new.dropship_product_id for share;
 if not found or not coalesce(v_active,false) then raise exception 'Produk dropship tidak tersedia.'; end if;
 if new.qty>coalesce(v_stock,0) then raise exception 'Stok supplier tidak mencukupi.'; end if;
 new.supplier_price:=coalesce(v_supplier_price,0)*new.qty;v_fee:=ceil(new.supplier_price::numeric*0.03)::bigint;new.shipping_fee_3pct:=v_fee;new.total:=new.supplier_price+v_fee;
 if coalesce(new.seller_sale_price,0)<new.total then raise exception 'Harga jual belum menutup biaya supplier dan layanan.'; end if;
 new.estimated_profit:=new.seller_sale_price-new.total;return new;
end;$$;
drop trigger if exists dropship_order_financial_guard on public.dropship_orders;
create trigger dropship_order_financial_guard before insert or update of dropship_product_id,qty,seller_sale_price on public.dropship_orders for each row execute function private.calculate_dropship_order_financials();
revoke all on function private.calculate_dropship_order_financials() from public,anon,authenticated;
