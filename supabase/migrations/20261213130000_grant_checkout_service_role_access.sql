-- Checkout server queries use the service_role client.
-- Keep these grants explicit so production and future environments behave consistently.
grant select on table public.product_variants to service_role;
grant select on table public.seller_payment_methods to service_role;

-- Checkout may mark an order cancelled if stock reservation or access-token creation fails.
grant update (status, note) on table public.orders to service_role;
