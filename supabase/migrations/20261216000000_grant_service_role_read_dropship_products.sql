-- Checkout server must resolve imported dropship products to their admin supplier warehouse.
-- Keep the grant read-only; no existing rows or RLS policies are changed.
grant select on table public.dropship_products to service_role;
