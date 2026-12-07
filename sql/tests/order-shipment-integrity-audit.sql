-- Read-only production-safe audit for order and multi-warehouse shipment integrity.
-- Returns one row per invariant. Expected issue_count is zero for every check.
select 'orders_without_store' as check_name, count(*)::bigint as issue_count
from public.orders o left join public.profiles p on p.id=o.store_id where p.id is null
union all
select 'shipments_without_order', count(*)::bigint
from public.order_shipments s left join public.orders o on o.id=s.order_id where o.id is null
union all
select 'shipments_without_warehouse', count(*)::bigint
from public.order_shipments s left join public.warehouses w on w.id=s.warehouse_id where w.id is null
union all
select 'active_products_without_active_owned_warehouse', count(*)::bigint
from public.products p
left join public.warehouses w on w.id=p.warehouse_id and w.owner_id=p.owner_id and w.is_active=true
where p.is_active=true and (p.warehouse_id is null or w.id is null)
union all
select 'orders_with_unknown_status', count(*)::bigint
from public.orders
where status not in ('pending','awaiting_shipping_quote','awaiting_payment','processing','shipped','completed','cancelled','payment_rejected','paid','done')
union all
select 'shipments_with_unknown_request_state', count(*)::bigint
from public.order_shipments
where request_state not in ('not_requested','created_unpaid','submitting','created','failed');
