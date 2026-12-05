-- RLS policies already restrict authenticated sellers to their own promos.
-- Anonymous visitors receive no direct table access; checkout uses the server-only service role.
grant select, insert, update, delete on table public.promos to authenticated;
grant select, insert, update, delete on table public.promos to service_role;
