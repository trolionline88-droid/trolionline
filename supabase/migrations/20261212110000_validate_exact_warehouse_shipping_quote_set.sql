create or replace function private.seller_confirm_order_shipping(p_order_id uuid, p_shipping_cost bigint)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $function$
declare
 v_order public.orders%rowtype;
 v_fee bigint;
 v_total bigint;
 v_remit bigint;
 v_reserved integer;
 v_expected integer;
 v_expected_warehouses integer;
 v_quoted_warehouses integer;
 v_quoted_total bigint;
begin
 if auth.uid() is null then raise exception 'not authorized' using errcode='42501'; end if;
 if p_shipping_cost is null or p_shipping_cost<0 or p_shipping_cost>100000000 then raise exception 'invalid shipping amount'; end if;
 select * into v_order from public.orders where id=p_order_id for update;
 if not found then raise exception 'order not found'; end if;
 if v_order.store_id<>auth.uid() and not private.is_platform_admin() then raise exception 'not authorized' using errcode='42501'; end if;
 if v_order.status<>'awaiting_shipping_quote' then raise exception 'order is not waiting for shipping quote'; end if;
 select count(*) into v_expected
 from jsonb_array_elements(v_order.items) item
 join public.products p on p.id=(item->>'product_id')::uuid and p.owner_id=v_order.store_id
 where coalesce(p.type,'fisik')<>'digital';
 select count(distinct coalesce(nullif(item->>'warehouse_id','')::uuid,p.warehouse_id))
 into v_expected_warehouses
 from jsonb_array_elements(v_order.items) item
 join public.products p on p.id=(item->>'product_id')::uuid and p.owner_id=v_order.store_id
 where coalesce(p.type,'fisik')<>'digital';
 if v_expected_warehouses < 1 then raise exception 'no physical warehouse found'; end if;
 -- Only warehouses represented by physical order items may satisfy the quote requirement.
 select count(*),coalesce(sum(s.shipping_cost),0)::bigint
 into v_quoted_warehouses,v_quoted_total
 from public.order_shipments s
 join public.warehouses w on w.id=s.warehouse_id and w.owner_id=v_order.store_id and w.is_active=true
 where s.order_id=p_order_id
   and s.warehouse_id in (
     select distinct coalesce(nullif(item->>'warehouse_id','')::uuid,p.warehouse_id)
     from jsonb_array_elements(v_order.items) item
     join public.products p on p.id=(item->>'product_id')::uuid and p.owner_id=v_order.store_id
     where coalesce(p.type,'fisik')<>'digital'
   )
   and s.request_state='not_requested'
   and s.shipping_cost>0
   and nullif(trim(s.courier),'') is not null
   and nullif(trim(s.service),'') is not null;
 if v_quoted_warehouses<>v_expected_warehouses or v_quoted_total<>p_shipping_cost then
  raise exception 'shipping quotes are incomplete or total does not match saved warehouse quotes';
 end if;
 update public.order_stock_reservations set expires_at=now()+interval '24 hours'
  where order_id=p_order_id and released_at is null and consumed_at is null and expires_at>now();
 get diagnostics v_reserved = row_count;
 if v_reserved<>v_expected then raise exception 'stock reservation expired; order must be placed again'; end if;
 v_fee:=least(round(p_shipping_cost*0.04)::bigint,3000);
 v_total:=coalesce(v_order.subtotal,0)+p_shipping_cost+v_fee+coalesce(v_order.insurance_fee,0)-coalesce(v_order.discount,0);
 v_remit:=p_shipping_cost+v_fee+coalesce(v_order.insurance_fee,0)+coalesce(v_order.affiliate_total,0);
 update public.orders set shipping_cost=p_shipping_cost,shipping_fee_platform=v_fee,total=v_total,
  seller_remittance_total=v_remit,status='awaiting_payment',
  note='Ongkir telah dikonfirmasi penjual. Silakan lakukan transfer sesuai total akhir.'
 where id=p_order_id;
 insert into public.audit_logs(actor_id,action,entity_type,entity_id,details)
 values(auth.uid(),'shipping_quote_confirmed','order',p_order_id::text,jsonb_build_object('shipping_cost',p_shipping_cost,'shipping_fee_platform',v_fee,'total',v_total,'stock_reservation_extended',true,'physical_items_reserved',v_reserved,'warehouse_quotes',v_quoted_warehouses));
 return jsonb_build_object('ok',true,'shipping_cost',p_shipping_cost,'shipping_fee_platform',v_fee,'total',v_total);
end;
$function$;
