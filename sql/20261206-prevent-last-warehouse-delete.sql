-- Keep at least one warehouse for each seller. This guard runs in the database,
-- so the rule also applies to direct API requests and concurrent delete attempts.
create or replace function private.prevent_last_warehouse_delete()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_count integer;
begin
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(old.owner_id::text, 0));
  select count(*) into v_count
  from public.warehouses
  where owner_id = old.owner_id;

  if v_count <= 1 then
    raise exception 'seller must keep at least one warehouse';
  end if;

  return old;
end;
$$;

drop trigger if exists warehouses_min_one_guard on public.warehouses;
create trigger warehouses_min_one_guard
before delete on public.warehouses
for each row execute function private.prevent_last_warehouse_delete();

revoke all on function private.prevent_last_warehouse_delete() from public, anon, authenticated;
