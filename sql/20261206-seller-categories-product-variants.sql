begin;
create table if not exists public.seller_categories (
 id uuid primary key default gen_random_uuid(),
 owner_id uuid not null references public.profiles(id) on delete cascade,
 name text not null check(char_length(trim(name)) between 2 and 60),
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now()
);
create unique index if not exists seller_categories_owner_name_unique on public.seller_categories(owner_id,lower(trim(name)));
alter table public.seller_categories enable row level security;
drop policy if exists seller_categories_owner_all on public.seller_categories;
create policy seller_categories_owner_all on public.seller_categories for all to authenticated
 using(owner_id=(select auth.uid())) with check(owner_id=(select auth.uid()));
grant select,insert,update,delete on table public.seller_categories to authenticated;

alter table public.product_variants add column if not exists sku text,
 add column if not exists is_active boolean not null default true,
 add column if not exists updated_at timestamptz not null default now();
create unique index if not exists product_variants_product_sku_unique on public.product_variants(product_id,upper(sku)) where sku is not null;
grant select,insert,update,delete on table public.product_variants to authenticated;
alter table public.product_variants drop constraint if exists product_variants_stock_nonnegative;
alter table public.product_variants add constraint product_variants_stock_nonnegative check(stock is null or stock>=0);
alter table public.product_variants drop constraint if exists product_variants_price_nonnegative;
alter table public.product_variants add constraint product_variants_price_nonnegative check(price is null or price>=0);

alter table public.order_stock_reservations add column if not exists variant_id uuid references public.product_variants(id) on delete restrict;
create index if not exists order_stock_reservations_variant_active_idx on public.order_stock_reservations(variant_id,expires_at) where released_at is null and consumed_at is null;

create or replace function public.reserve_order_stock(p_order_id uuid)
returns jsonb language plpgsql security definer set search_path=''
as $function$
declare v_order public.orders%rowtype; v_item jsonb; v_product public.products%rowtype; v_variant public.product_variants%rowtype; v_promo public.promos%rowtype; v_reserved bigint; v_flash_reserved bigint; v_quantity integer; v_flash_promo_id uuid; v_variant_id uuid;
begin
 if coalesce(auth.jwt()->>'role','')<>'service_role' then raise exception 'not authorized' using errcode='42501'; end if;
 select * into v_order from public.orders where id=p_order_id for update;
 if not found then raise exception 'order not found'; end if;
 if v_order.status<>'awaiting_shipping_quote' then raise exception 'order is not reservable'; end if;
 if exists(select 1 from public.order_stock_reservations where order_id=p_order_id) then raise exception 'stock already reserved'; end if;
 for v_item in select value from jsonb_array_elements(v_order.items) order by value->>'product_id',value->>'variant_id' loop
  v_quantity:=(v_item->>'quantity')::integer;
  if v_quantity is null or v_quantity<1 then raise exception 'invalid order quantity'; end if;
  select * into v_product from public.products where id=(v_item->>'product_id')::uuid and owner_id=v_order.store_id and is_active=true for update;
  if not found then raise exception 'product unavailable'; end if;
  v_variant_id:=nullif(v_item->>'variant_id','')::uuid;
  if v_variant_id is not null then
   select * into v_variant from public.product_variants where id=v_variant_id and product_id=v_product.id and is_active=true for update;
   if not found then raise exception 'product variant unavailable'; end if;
   select coalesce(sum(quantity),0) into v_reserved from public.order_stock_reservations where variant_id=v_variant.id and released_at is null and consumed_at is null and expires_at>now();
   if coalesce(v_variant.stock,0)-v_reserved<v_quantity then raise exception 'insufficient variant stock'; end if;
  else
   select coalesce(sum(quantity),0) into v_reserved from public.order_stock_reservations where product_id=v_product.id and variant_id is null and released_at is null and consumed_at is null and expires_at>now();
   if coalesce(v_product.stock,0)-v_reserved<v_quantity then raise exception 'insufficient available stock'; end if;
  end if;
  v_flash_promo_id:=nullif(v_item->>'flash_promo_id','')::uuid;
  if v_flash_promo_id is not null then
   select * into v_promo from public.promos where id=v_flash_promo_id and owner_id=v_order.store_id and kind='flash_sale' and is_active=true for update;
   if not found or v_promo.flash_stock is null or v_promo.flash_stock<1 or v_promo.flash_start is null or v_promo.flash_end is null or v_promo.flash_start>now() or v_promo.flash_end<=now() or not(v_product.id=any(coalesce(v_promo.product_ids,array[]::uuid[]))) then raise exception 'flash sale is no longer available'; end if;
   select coalesce(sum(quantity),0) into v_flash_reserved from public.order_stock_reservations where flash_promo_id=v_flash_promo_id and (consumed_at is not null or (released_at is null and expires_at>now()));
   if v_flash_reserved+v_quantity>v_promo.flash_stock then raise exception 'flash sale quota exhausted'; end if;
  end if;
  insert into public.order_stock_reservations(order_id,product_id,variant_id,quantity,expires_at,flash_promo_id) values(p_order_id,v_product.id,v_variant_id,v_quantity,now()+interval '48 hours',v_flash_promo_id);
 end loop;
 return jsonb_build_object('ok',true,'expires_at',now()+interval '48 hours');
end;$function$;

create or replace function public.seller_review_order_payment(p_submission_id uuid,p_approve boolean,p_note text default null)
returns jsonb language plpgsql security definer set search_path=''
as $function$
declare v_submission public.order_payment_submissions%rowtype; v_order public.orders%rowtype; v_item jsonb; v_reservation public.order_stock_reservations%rowtype; v_updated integer; v_reservation_count integer; v_all_reservation_count integer; v_expected integer;
begin
 if auth.uid() is null then raise exception 'not authorized' using errcode='42501'; end if;
 select * into v_submission from public.order_payment_submissions where id=p_submission_id for update;
 if not found then raise exception 'payment submission not found'; end if;
 select * into v_order from public.orders where id=v_submission.order_id for update;
 if not found then raise exception 'order not found'; end if;
 if v_order.store_id<>auth.uid() and not private.is_platform_admin() then raise exception 'not authorized' using errcode='42501'; end if;
 if v_submission.status<>'pending' then raise exception 'payment already reviewed'; end if;
 if p_approve then
  v_expected:=jsonb_array_length(v_order.items);
  select count(*) into v_all_reservation_count from public.order_stock_reservations where order_id=v_order.id;
  select count(*) into v_reservation_count from public.order_stock_reservations where order_id=v_order.id and released_at is null and consumed_at is null and expires_at>now();
  if v_all_reservation_count>0 then
   if v_reservation_count<>v_expected then raise exception 'stock reservation expired; payment cannot be verified'; end if;
   for v_reservation in select * from public.order_stock_reservations where order_id=v_order.id and released_at is null and consumed_at is null and expires_at>now() order by product_id for update loop
    if v_reservation.variant_id is not null then
     update public.product_variants set stock=stock-v_reservation.quantity,updated_at=now() where id=v_reservation.variant_id and product_id=v_reservation.product_id and is_active=true and stock>=v_reservation.quantity;
    else
     update public.products set stock=stock-v_reservation.quantity where id=v_reservation.product_id and owner_id=v_order.store_id and stock>=v_reservation.quantity;
    end if;
    get diagnostics v_updated=row_count;
    if v_updated=0 then raise exception 'reserved stock could not be consumed'; end if;
    update public.products set sold_count=coalesce(sold_count,0)+v_reservation.quantity where id=v_reservation.product_id and owner_id=v_order.store_id;
   end loop;
   update public.order_stock_reservations set consumed_at=now() where order_id=v_order.id and released_at is null and consumed_at is null and expires_at>now();
  else
   for v_item in select value from jsonb_array_elements(v_order.items) loop
    if nullif(v_item->>'variant_id','') is not null then
     update public.product_variants set stock=stock-(v_item->>'quantity')::integer,updated_at=now() where id=(v_item->>'variant_id')::uuid and product_id=(v_item->>'product_id')::uuid and is_active=true and stock>=(v_item->>'quantity')::integer;
    else
     update public.products set stock=stock-(v_item->>'quantity')::integer where id=(v_item->>'product_id')::uuid and owner_id=v_order.store_id and stock>=(v_item->>'quantity')::integer;
    end if;
    get diagnostics v_updated=row_count;
    if v_updated=0 then raise exception 'insufficient stock at payment verification'; end if;
    update public.products set sold_count=coalesce(sold_count,0)+(v_item->>'quantity')::integer where id=(v_item->>'product_id')::uuid and owner_id=v_order.store_id;
   end loop;
  end if;
 end if;
 update public.order_payment_submissions set status=case when p_approve then 'verified' else 'rejected' end,reviewed_at=now(),reviewed_by=auth.uid(),note=coalesce(nullif(trim(p_note),''),note) where id=p_submission_id;
 update public.orders set payment_status=case when p_approve then 'verified' else 'rejected' end,status=case when p_approve then 'processing' else 'payment_rejected' end,paid_at=case when p_approve then now() else paid_at end where id=v_order.id;
 if p_approve then
  insert into public.platform_ledger(seller_id,order_id,kind,amount,direction,reference_type,reference_id,note)
  select v_order.store_id,v_order.id,x.kind,x.amount,'debit','order_remittance',v_order.id,'Kewajiban setoran seller dari pesanan '||v_order.code
  from (values ('shipping_deposit'::text,coalesce(v_order.shipping_cost,0)),('shipping_fee'::text,coalesce(v_order.shipping_fee_platform,0)),('insurance'::text,coalesce(v_order.insurance_fee,0)),('affiliate_payable'::text,coalesce(v_order.affiliate_total,0))) as x(kind,amount)
  where x.amount>0 on conflict do nothing;
 end if;
 insert into public.audit_logs(actor_id,action,entity_type,entity_id,details) values(auth.uid(),case when p_approve then 'order_payment_verified' else 'order_payment_rejected' end,'order',v_order.id::text,jsonb_build_object('submission_id',p_submission_id,'note',p_note,'stock_reservation_consumed',p_approve,'remittance_ledger_recorded',p_approve));
 return jsonb_build_object('ok',true,'order_id',v_order.id,'payment_status',case when p_approve then 'verified' else 'rejected' end);
end;$function$;

revoke all on function public.reserve_order_stock(uuid) from public,anon,authenticated;
grant execute on function public.reserve_order_stock(uuid) to service_role;
commit;