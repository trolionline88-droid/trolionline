ALTER TABLE public.warehouses
  ADD COLUMN IF NOT EXISTS mengantar_address_id text;

ALTER TABLE public.orders
  ADD COLUMN IF NOT EXISTS mengantar_order_id text,
  ADD COLUMN IF NOT EXISTS mengantar_batch_id text,
  ADD COLUMN IF NOT EXISTS mengantar_request_state text NOT NULL DEFAULT 'not_requested',
  ADD COLUMN IF NOT EXISTS mengantar_created_at timestamptz;

ALTER TABLE public.orders
  DROP CONSTRAINT IF EXISTS orders_mengantar_request_state_check;
ALTER TABLE public.orders
  ADD CONSTRAINT orders_mengantar_request_state_check
  CHECK (mengantar_request_state IN ('not_requested','submitting','created','created_unpaid','failed'));

COMMENT ON COLUMN public.warehouses.mengantar_address_id IS
  'Saved pickup address _id returned by Mengantar POST /address; required for POST /order pickup.address_id.';
COMMENT ON COLUMN public.orders.mengantar_request_state IS
  'Idempotency state for creating an external Mengantar shipment.';
