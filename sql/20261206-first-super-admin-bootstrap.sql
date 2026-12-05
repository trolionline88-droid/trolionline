create or replace function public.bootstrap_first_super_admin(p_user_id uuid)
returns jsonb
language plpgsql
security definer
set search_path to ''
as $function$
declare v_confirmed_at timestamptz;
begin
  perform pg_catalog.pg_advisory_xact_lock(74120612026);
  select email_confirmed_at into v_confirmed_at
  from auth.users where id=p_user_id for update;
  if not found or v_confirmed_at is null then
    raise exception 'owner email must be confirmed' using errcode='42501';
  end if;
  if exists(select 1 from public.platform_admins) then
    raise exception 'first super admin already exists' using errcode='23505';
  end if;
  insert into public.platform_admins(user_id) values(p_user_id);
  insert into public.audit_logs(actor_id,action,entity_type,entity_id,details)
  values(p_user_id,'bootstrap_first_super_admin','platform_admin',p_user_id::text,'{"method":"confirmed_owner_email"}'::jsonb);
  return jsonb_build_object('ok',true);
end;
$function$;
revoke all on function public.bootstrap_first_super_admin(uuid) from public, anon, authenticated;
grant execute on function public.bootstrap_first_super_admin(uuid) to service_role;
