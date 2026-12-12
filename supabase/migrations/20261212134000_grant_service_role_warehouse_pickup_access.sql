-- The Mengantar pickup endpoint uses the server-only service-role client
-- to read a seller-owned warehouse and persist the provider pickup address ID.
-- Keep these narrow table privileges explicit; do not modify or remove any data.
grant select, update on table public.warehouses to service_role;
