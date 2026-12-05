-- RLS policies restrict authenticated sellers/admins to their permitted rows.
-- Checkout server uses the service role for read-only promo validation.
grant select, insert, update on table public.promos to authenticated;
revoke delete on table public.promos from authenticated;
grant select on table public.promos to service_role;
revoke insert, update, delete on table public.promos from service_role;
