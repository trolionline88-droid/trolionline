-- Durable login throttling: independent limits per account identifier and source IP.
create table if not exists private.auth_login_rate_limits (
  rate_key text primary key,
  window_started_at timestamptz not null,
  attempt_count integer not null check (attempt_count > 0),
  updated_at timestamptz not null default now()
);
revoke all on table private.auth_login_rate_limits from public, anon, authenticated;
grant select, insert, update, delete on table private.auth_login_rate_limits to service_role;
create or replace function public.consume_login_rate_limit(p_key text, p_limit integer)
returns boolean language plpgsql security definer set search_path = ''
as $function$
declare v_count integer;
begin
  if p_key is null or length(p_key) < 20 or length(p_key) > 128 or p_limit < 1 or p_limit > 100 then return false; end if;
  insert into private.auth_login_rate_limits(rate_key,window_started_at,attempt_count,updated_at)
  values(p_key,pg_catalog.now(),1,pg_catalog.now())
  on conflict(rate_key) do update set
    window_started_at=case when private.auth_login_rate_limits.window_started_at < pg_catalog.now()-interval '15 minutes' then pg_catalog.now() else private.auth_login_rate_limits.window_started_at end,
    attempt_count=case when private.auth_login_rate_limits.window_started_at < pg_catalog.now()-interval '15 minutes' then 1 else private.auth_login_rate_limits.attempt_count+1 end,
    updated_at=pg_catalog.now()
  returning attempt_count into v_count;
  return v_count <= p_limit;
end;
$function$;
revoke all on function public.consume_login_rate_limit(text,integer) from public,anon,authenticated;
grant execute on function public.consume_login_rate_limit(text,integer) to service_role;
