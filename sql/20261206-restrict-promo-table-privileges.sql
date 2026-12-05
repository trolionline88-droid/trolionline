revoke delete on table public.promos from authenticated;
grant select, insert, update on table public.promos to authenticated;
revoke insert, update, delete on table public.promos from service_role;
grant select on table public.promos to service_role;
