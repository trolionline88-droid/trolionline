-- Finance ledger receivables, verified deposits, and admin-only reports.
create unique index if not exists platform_ledger_one_order_remittance_kind
on public.platform_ledger(order_id,kind,reference_type)
where order_id is not null and reference_type='order_remittance';

-- Order verification records amounts owed by the seller. Verified seller deposits
-- are credited separately by admin_review_seller_deposit and offset these amounts.
create or replace function public.seller_review_order_payment(p_submission_id uuid, p_approve boolean, p_note text default null)
returns jsonb language plpgsql security definer set search_path to ''
as $function$
declare
 v_submission public.order_payment_submissions%rowtype;
 v_order public.orders%rowtype;
 v_item jsonb;
 v_reservation public.order_stock_reservations%rowtype;
 v_updated integer;
 v_reservation_count integer;
 v_all_reservation_count integer;
 v_expected integer;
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
  select count(*) into v_reservation_count from public.order_stock_reservations
   where order_id=v_order.id and released_at is null and consumed_at is null and expires_at>now();
  if v_all_reservation_count>0 then
   if v_reservation_count<>v_expected then raise exception 'stock reservation expired; payment cannot be verified'; end if;
   for v_reservation in select * from public.order_stock_reservations
    where order_id=v_order.id and released_at is null and consumed_at is null and expires_at>now()
    order by product_id for update
   loop
    update public.products set stock=stock-v_reservation.quantity,sold_count=coalesce(sold_count,0)+v_reservation.quantity
     where id=v_reservation.product_id and owner_id=v_order.store_id and stock>=v_reservation.quantity;
    get diagnostics v_updated = row_count;
    if v_updated=0 then raise exception 'reserved stock could not be consumed'; end if;
   end loop;
   update public.order_stock_reservations set consumed_at=now()
    where order_id=v_order.id and released_at is null and consumed_at is null and expires_at>now();
  else
   for v_item in select value from jsonb_array_elements(v_order.items) loop
    update public.products set stock=stock-(v_item->>'quantity')::integer,
     sold_count=coalesce(sold_count,0)+(v_item->>'quantity')::integer
     where id=(v_item->>'product_id')::uuid and owner_id=v_order.store_id and stock >= (v_item->>'quantity')::integer;
    get diagnostics v_updated = row_count;
    if v_updated=0 then raise exception 'insufficient stock at payment verification'; end if;
   end loop;
  end if;
 end if;
 update public.order_payment_submissions set status=case when p_approve then 'verified' else 'rejected' end,
  reviewed_at=now(),reviewed_by=auth.uid(),note=coalesce(nullif(trim(p_note),''),note) where id=p_submission_id;
 update public.orders set payment_status=case when p_approve then 'verified' else 'rejected' end,
  status=case when p_approve then 'processing' else 'payment_rejected' end,
  paid_at=case when p_approve then now() else paid_at end where id=v_order.id;
 if p_approve then
  insert into public.platform_ledger(seller_id,order_id,kind,amount,direction,reference_type,reference_id,note)
  select v_order.store_id,v_order.id,x.kind,x.amount,'debit','order_remittance',v_order.id,
   'Kewajiban setoran seller dari pesanan '||v_order.code
  from (values
   ('shipping_deposit'::text,coalesce(v_order.shipping_cost,0)),
   ('shipping_fee'::text,coalesce(v_order.shipping_fee_platform,0)),
   ('insurance'::text,coalesce(v_order.insurance_fee,0)),
   ('affiliate_payable'::text,coalesce(v_order.affiliate_total,0))
  ) as x(kind,amount) where x.amount>0 on conflict do nothing;
 end if;
 insert into public.audit_logs(actor_id,action,entity_type,entity_id,details)
 values(auth.uid(),case when p_approve then 'order_payment_verified' else 'order_payment_rejected' end,
  'order',v_order.id::text,jsonb_build_object('submission_id',p_submission_id,'note',p_note,
   'stock_reservation_consumed',p_approve,'remittance_ledger_recorded',p_approve));
 return jsonb_build_object('ok',true,'order_id',v_order.id,'payment_status',case when p_approve then 'verified' else 'rejected' end);
end;
$function$;

create or replace function public.admin_review_seller_deposit(p_deposit_id uuid, p_approve boolean, p_note text default null)
returns jsonb language plpgsql security definer set search_path to ''
as $function$
declare v_deposit public.seller_deposits%rowtype; v_kind text;
begin
 if auth.uid() is null or not private.is_platform_admin() then raise exception 'not authorized' using errcode='42501'; end if;
 select * into v_deposit from public.seller_deposits where id=p_deposit_id for update;
 if not found then raise exception 'deposit not found'; end if;
 if v_deposit.status<>'pending' then raise exception 'deposit already reviewed'; end if;
 update public.seller_deposits set status=case when p_approve then 'verified' else 'rejected' end,
  reviewed_at=now(),reviewed_by=auth.uid(),note=coalesce(nullif(trim(p_note),''),note) where id=p_deposit_id;
 if p_approve then
  v_kind:=case v_deposit.purpose when 'shipping' then 'shipping_deposit' when 'affiliate' then 'affiliate_payable'
   when 'insurance' then 'insurance' when 'platform_fee' then 'shipping_fee' else 'adjustment' end;
  insert into public.platform_ledger(seller_id,kind,amount,direction,reference_type,reference_id,note)
  values(v_deposit.seller_id,v_kind,v_deposit.amount,'credit','seller_deposit',p_deposit_id,
   'Setoran seller diverifikasi: '||v_deposit.purpose);
 end if;
 insert into public.audit_logs(actor_id,action,entity_type,entity_id,details)
 values(auth.uid(),case when p_approve then 'seller_deposit_verified' else 'seller_deposit_rejected' end,
  'seller_deposit',p_deposit_id::text,jsonb_build_object('seller_id',v_deposit.seller_id,'amount',v_deposit.amount,
   'purpose',v_deposit.purpose,'ledger_kind',case when p_approve then v_kind else null end,'note',p_note));
 return jsonb_build_object('ok',true,'status',case when p_approve then 'verified' else 'rejected' end);
end;
$function$;

create or replace view public.admin_finance_daily_summary with (security_invoker=true) as
select created_at::date as ledger_date,kind,direction,count(*)::bigint as entry_count,sum(amount)::bigint as total_amount
from public.platform_ledger group by created_at::date,kind,direction;

create or replace view public.admin_finance_seller_reconciliation with (security_invoker=true) as
select seller_id,kind,sum(amount) filter(where direction='debit')::bigint as amount_due,
 sum(amount) filter(where direction='credit')::bigint as amount_received,
 (coalesce(sum(amount) filter(where direction='debit'),0)-coalesce(sum(amount) filter(where direction='credit'),0))::bigint as outstanding_amount
from public.platform_ledger where seller_id is not null group by seller_id,kind;

create or replace view public.admin_finance_kind_summary with (security_invoker=true) as
select kind,coalesce(sum(amount) filter(where direction='credit'),0)::bigint as total_received,
 coalesce(sum(amount) filter(where direction='debit'),0)::bigint as total_due,
 (coalesce(sum(amount) filter(where direction='debit'),0)-coalesce(sum(amount) filter(where direction='credit'),0))::bigint as outstanding_amount,
 count(*)::bigint as entry_count
from public.platform_ledger group by kind;

grant select on public.admin_finance_daily_summary,public.admin_finance_seller_reconciliation,public.admin_finance_kind_summary to authenticated;

-- Sellers can read only their own ledger entries and an aggregate of their balances.
create policy ledger_seller_read_own on public.platform_ledger
for select to authenticated using (seller_id=(select auth.uid()));

create or replace view public.seller_finance_reconciliation
with (security_invoker=true)
as
select seller_id,kind,
 coalesce(sum(amount) filter(where direction='debit'),0)::bigint as amount_due,
 coalesce(sum(amount) filter(where direction='credit'),0)::bigint as amount_received,
 (coalesce(sum(amount) filter(where direction='debit'),0)-
  coalesce(sum(amount) filter(where direction='credit'),0))::bigint as outstanding_amount
from public.platform_ledger where seller_id=(select auth.uid())
group by seller_id,kind;

grant select on public.seller_finance_reconciliation to authenticated;
