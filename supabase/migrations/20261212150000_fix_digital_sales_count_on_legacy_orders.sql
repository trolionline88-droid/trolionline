-- Fix digital sold_count double counting on mixed legacy orders.
begin;
create or replace function private.seller_review_order_payment(
 p_submission_id uuid,p_approve boolean,p_note text default null
)
returns jsonb
language plpgsql
security definer
set search_path=''
as $function$
declare
 v_submission public.order_payment_submissions%rowtype;
 v_order public.orders%rowtype;
 v_item jsonb;
 v_reservation public.order_stock_reservations%rowtype;
 v_updated integer;
 v_reservation_count integer;
 v_expected_physical integer;
 v_digital_item record;
begin
 if auth.uid() is null then raise exception 'not authorized' using errcode='42501'; end if;
 select * into v_submission from public.order_payment_submissions where id=p_submission_id for update;
 if not found then raise exception 'payment submission not found'; end if;
 select * into v_order from public.orders where id=v_submission.order_id for update;
 if not found then raise exception 'order not found'; end if;
 if v_order.store_id<>auth.uid() and not private.is_platform_admin() then
  raise exception 'not authorized' using errcode='42501';
 end if;
 if v_submission.status<>'pending' then raise exception 'payment already reviewed'; end if;

 if p_approve then
  select count(*) into v_expected_physical
  from jsonb_array_elements(v_order.items) item
  join public.products p on p.id=(item->>'product_id')::uuid and p.owner_id=v_order.store_id
  where coalesce(p.type,'fisik')<>'digital';
  select count(*) into v_reservation_count from public.order_stock_reservations
   where order_id=v_order.id and released_at is null and consumed_at is null and expires_at>now();

  if v_expected_physical>0 and v_reservation_count>0 then
   if v_reservation_count<>v_expected_physical then
    raise exception 'stock reservation expired; payment cannot be verified';
   end if;
   for v_reservation in
    select * from public.order_stock_reservations
    where order_id=v_order.id and released_at is null and consumed_at is null and expires_at>now()
    order by product_id,variant_id for update
   loop
    update public.order_stock_reservations set consumed_at=now() where id=v_reservation.id;
    if v_reservation.variant_id is not null then
     update public.product_variants set stock=stock-v_reservation.quantity,updated_at=now()
      where id=v_reservation.variant_id and product_id=v_reservation.product_id and stock>=v_reservation.quantity;
    else
     update public.products set stock=stock-v_reservation.quantity
      where id=v_reservation.product_id and owner_id=v_order.store_id and coalesce(type,'fisik')<>'digital'
       and stock>=v_reservation.quantity;
    end if;
    get diagnostics v_updated=row_count;
    if v_updated=0 then raise exception 'reserved stock could not be consumed'; end if;
    update public.products set sold_count=coalesce(sold_count,0)+v_reservation.quantity
     where id=v_reservation.product_id and owner_id=v_order.store_id;
   end loop;
  elsif v_expected_physical>0 then
   -- Legacy order without reservations: retain the previous stock check path.
   for v_item in select value from jsonb_array_elements(v_order.items) loop
    if exists(select 1 from public.products p where p.id=(v_item->>'product_id')::uuid
      and p.owner_id=v_order.store_id and coalesce(p.type,'fisik')='digital') then
      -- Digital sales are counted once by the shared block below.
      null;
    elsif nullif(v_item->>'variant_id','') is not null then
     update public.product_variants set stock=stock-(v_item->>'quantity')::integer,updated_at=now()
      where id=(v_item->>'variant_id')::uuid and product_id=(v_item->>'product_id')::uuid
       and is_active=true and stock>=(v_item->>'quantity')::integer;
     get diagnostics v_updated=row_count;
     if v_updated=0 then raise exception 'insufficient stock at payment verification'; end if;
     update public.products set sold_count=coalesce(sold_count,0)+(v_item->>'quantity')::integer
      where id=(v_item->>'product_id')::uuid and owner_id=v_order.store_id;
    else
     update public.products set stock=stock-(v_item->>'quantity')::integer,
       sold_count=coalesce(sold_count,0)+(v_item->>'quantity')::integer
      where id=(v_item->>'product_id')::uuid and owner_id=v_order.store_id
       and coalesce(type,'fisik')<>'digital' and stock>=(v_item->>'quantity')::integer;
     get diagnostics v_updated=row_count;
     if v_updated=0 then raise exception 'insufficient stock at payment verification'; end if;
    end if;
   end loop;
  end if;

  -- Count digital sales without changing physical inventory.
  for v_digital_item in
   select (item->>'product_id')::uuid as product_id,(item->>'quantity')::integer as quantity
   from jsonb_array_elements(v_order.items) item
   join public.products p on p.id=(item->>'product_id')::uuid and p.owner_id=v_order.store_id
   where coalesce(p.type,'fisik')='digital'
  loop
   update public.products set sold_count=coalesce(sold_count,0)+v_digital_item.quantity
    where id=v_digital_item.product_id and owner_id=v_order.store_id;
  end loop;
 end if;

 update public.order_payment_submissions
  set status=case when p_approve then 'verified' else 'rejected' end,
   reviewed_at=now(),reviewed_by=auth.uid(),note=coalesce(nullif(trim(p_note),''),note)
  where id=p_submission_id;
 update public.orders
  set payment_status=case when p_approve then 'verified' else 'rejected' end,
   status=case when p_approve then 'processing' else 'payment_rejected' end,
   paid_at=case when p_approve then now() else paid_at end
  where id=v_order.id;
 if p_approve then
  insert into public.platform_ledger(seller_id,order_id,kind,amount,direction,reference_type,reference_id,note)
  select v_order.store_id,v_order.id,x.kind,x.amount,'debit','order_remittance',v_order.id,
   'Kewajiban setoran seller dari pesanan '||v_order.code
  from (values
   ('shipping_deposit'::text,coalesce(v_order.shipping_cost,0)),
   ('shipping_fee'::text,coalesce(v_order.shipping_fee_platform,0)),
   ('insurance'::text,coalesce(v_order.insurance_fee,0)),
   ('affiliate_payable'::text,coalesce(v_order.affiliate_total,0))
  ) as x(kind,amount)
  where x.amount>0 on conflict do nothing;
 end if;
 insert into public.audit_logs(actor_id,action,entity_type,entity_id,details)
 values(auth.uid(),case when p_approve then 'order_payment_verified' else 'order_payment_rejected' end,
  'order',v_order.id::text,jsonb_build_object('submission_id',p_submission_id,'note',p_note,
  'stock_reservation_consumed',p_approve,'remittance_ledger_recorded',p_approve));
 return jsonb_build_object('ok',true,'order_id',v_order.id,'payment_status',case when p_approve then 'verified' else 'rejected' end);
end;
$function$;
commit;
