-- Tighten execution grants for private privileged RPCs and trigger-only routines.
-- The public wrappers remain callable by authenticated users only.
REVOKE ALL ON FUNCTION private.admin_review_withdrawal(uuid,text,text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.admin_review_withdrawal(uuid,text,text) TO authenticated;

REVOKE ALL ON FUNCTION private.request_withdrawal(bigint) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.request_withdrawal(bigint) TO authenticated;

-- Trigger functions are invoked by PostgreSQL triggers, not by client RPC calls.
REVOKE ALL ON FUNCTION private.enforce_stock_not_below_reserved() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION private.enforce_warehouse_limit() FROM PUBLIC, anon;
