-- Enforce the documented order lifecycle and keep privileged internals server-only.
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid='public.orders'::regclass
      AND conname='orders_status_check'
  ) THEN
    ALTER TABLE public.orders
      ADD CONSTRAINT orders_status_check
      CHECK (status = ANY (ARRAY[
        'pending','awaiting_shipping_quote','awaiting_payment',
        'processing','shipped','completed','cancelled',
        'payment_rejected','paid','done'
      ])) NOT VALID;
  END IF;
END $$;
ALTER TABLE public.orders VALIDATE CONSTRAINT orders_status_check;

-- These tables intentionally have no client RLS policies. Revoke direct
-- client privileges as an additional guard; privileged server operations use service_role
-- or narrowly scoped SECURITY DEFINER functions in the private schema.
REVOKE ALL PRIVILEGES ON TABLE
  public.order_access_tokens,
  public.order_stock_reservations,
  public.platform_admins
FROM anon, authenticated;

COMMENT ON TABLE public.order_access_tokens IS
  'Server-only hashed guest order access tokens. RLS intentionally has no client policies; service_role access only.';
COMMENT ON TABLE public.order_stock_reservations IS
  'Server-only inventory reservations. RLS intentionally has no client policies; service_role access only.';
COMMENT ON TABLE public.platform_admins IS
  'Private platform administrator allowlist. RLS intentionally has no client policies; accessed only by guarded SECURITY DEFINER functions in private schema.';
