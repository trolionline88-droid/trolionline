begin;
create or replace function private.place_dropship_order(p_product_id uuid,p_quantity integer,p_seller_sale_price_per_unit bigint)
returns uuid language plpgsql security definer set search_path='public','private','pg_temp'
as $function$
declare v_seller_id uuid:=auth.uid(); v_product public.dropship_products%rowtype; v_supplier_total bigint; v_sale_total bigint; v_fee bigint; v_profit bigint; v_order_id uuid; v_supplier_active boolean;
begin
 if v_seller_id is null then raise exception 'Silakan masuk terlebih dahulu.'; end if;
 if p_quantity is null or p_quantity<1 or p_quantity>10000 then raise exception 'Jumlah pesanan tidak valid.'; end if;
 if p_seller_sale_price_per_unit is null or p_seller_sale_price_per_unit<0 then raise exception 'Harga jual tidak valid.'; end if;
 select * into v_product from public.dropship_products where id=p_product_id and is_active=true and status='active' for update;
 if not found then raise exception 'Produk tidak tersedia atau sudah nonaktif.'; end if;
 if v_product.warehouse_id is null then raise exception 'Supplier produk belum ditentukan.'; end if;
 select is_active into v_supplier_active from public.warehouses where id=v_product.warehouse_id and kind='supplier' and owner_id is null;
 if not found or not coalesce(v_supplier_active,false) then raise exception 'Supplier produk sedang tidak aktif.'; end if;
 if v_product.stock<p_quantity then raise exception 'Stok produk tidak mencukupi.'; end if;
 if p_seller_sale_price_per_unit<coalesce(v_product.supplier_price,0) then raise exception 'Harga jual tidak boleh lebih rendah dari harga supplier.'; end if;
 v_supplier_total:=coalesce(v_product.supplier_price,0)::bigint*p_quantity; v_sale_total:=p_seller_sale_price_per_unit*p_quantity; v_fee:=ceil(v_supplier_total*0.03)::bigint; v_profit:=v_sale_total-v_supplier_total-v_fee;
 if v_profit<0 then raise exception 'Harga jual belum menutup biaya layanan 3 persen.'; end if;
 update public.dropship_products set stock=stock-p_quantity where id=p_product_id and stock>=p_quantity;
 if not found then raise exception 'Stok berubah. Silakan muat ulang katalog.'; end if;
 insert into public.dropship_orders(seller_id,dropship_product_id,qty,supplier_price,seller_sale_price,estimated_profit,shipping_fee_3pct,total,status)
 values(v_seller_id,p_product_id,p_quantity,v_supplier_total,v_sale_total,v_profit,v_fee,v_supplier_total+v_fee,'waiting') returning id into v_order_id;
 return v_order_id;
end;
$function$;
revoke all on function private.place_dropship_order(uuid,integer,bigint) from public,anon,authenticated;
grant execute on function private.place_dropship_order(uuid,integer,bigint) to authenticated;
create or replace function private.sync_dropship_supplier_status()
returns trigger language plpgsql set search_path=''
as $$
begin
 if old.is_active is distinct from new.is_active and new.kind='supplier' and new.owner_id is null and new.is_active=false then
  update public.dropship_products set is_active=false,status='draft',updated_at=now()
  where warehouse_id=new.id and (is_active=true or status<>'draft');
 end if;
 return new;
end;
$$;
drop trigger if exists sync_dropship_supplier_status_after_update on public.warehouses;
create trigger sync_dropship_supplier_status_after_update after update of is_active on public.warehouses for each row execute function private.sync_dropship_supplier_status();
revoke all on function private.sync_dropship_supplier_status() from public,anon,authenticated;
create or replace function private.enforce_warehouse_limit()
returns trigger language plpgsql security definer set search_path=''
as $
declare v_count integer; v_status text; v_membership text; v_expiry timestamptz;
begin
 if new.owner_id is null then
  if new.kind='supplier' and private.is_platform_admin() then return new; end if;
  raise exception 'warehouse owner is required';
 end if;
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(new.owner_id::text,0));
 if tg_op='UPDATE' and old.owner_id is not distinct from new.owner_id then return new; end if;
 select seller_status,membership_status,membership_expires_at into v_status,v_membership,v_expiry from public.profiles where id=new.owner_id for update;
 if not found or v_status<>'active' or v_membership<>'active' or v_expiry is null or v_expiry<=now() then raise exception 'active membership required'; end if;
 select count(*) into v_count from public.warehouses where owner_id=new.owner_id;
 if v_count>=5 then raise exception 'maximum 5 warehouses per seller'; end if;
 return new;
end;
$;
revoke all on function private.enforce_warehouse_limit() from public,anon,authenticated;
commit;