-- Trigger functions are invoked by PostgreSQL, not by API clients.
-- Remove inherited RPC execution and pin every object reference explicitly.
alter function private.protect_seller_custom_domain_status()
  set search_path = '';

revoke all on function private.protect_seller_custom_domain_status()
  from public, anon, authenticated;
