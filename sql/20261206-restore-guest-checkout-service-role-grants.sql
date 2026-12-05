-- Restore only server-side privileges required by guest checkout and payment-proof upload.
-- service_role is server-only and retains BYPASSRLS; no anon/authenticated privileges are added.
grant select on table
  public.profiles,
  public.products,
  public.promos,
  public.orders,
  public.order_access_tokens,
  public.order_payment_submissions
to service_role;

grant insert, delete on table public.orders to service_role;
grant insert on table public.order_access_tokens to service_role;
grant insert on table public.order_payment_submissions to service_role;
grant insert on table public.audit_logs to service_role;
