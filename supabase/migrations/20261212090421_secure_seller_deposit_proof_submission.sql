-- Seller deposit submissions must pass through the authenticated server endpoint.
-- Preserve existing rows and admin review access; only change who may create new rows.
drop policy if exists seller_deposit_insert on public.seller_deposits;
revoke insert on public.seller_deposits from anon, authenticated;
grant insert on public.seller_deposits to service_role;
