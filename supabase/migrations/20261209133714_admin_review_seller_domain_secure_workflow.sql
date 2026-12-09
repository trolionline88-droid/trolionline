create or replace function private.admin_review_seller_domain(
  p_seller_id uuid,
  p_action text,
  p_dns_verified boolean default false
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_domain text;
  v_status text;
begin
  if auth.uid() is null or not private.is_platform_admin() then
    raise exception 'not authorized' using errcode = '42501';
  end if;
  if p_action not in ('approve','recheck','reject') then
    raise exception 'invalid action' using errcode = '22023';
  end if;
  select custom_domain into v_domain
  from public.profiles
  where id = p_seller_id and domain_type = 'custom'
  for update;
  if not found or v_domain is null then
    raise exception 'custom domain request not found' using errcode = 'P0002';
  end if;
  if p_action = 'approve' and p_dns_verified is not true then
    raise exception 'DNS and HTTPS must be verified before activation' using errcode = '22023';
  end if;
  v_status := case when p_action = 'approve' then 'active'
                   when p_action = 'reject' then 'rejected'
                   else 'pending_dns' end;
  update public.profiles set domain_status = v_status where id = p_seller_id;
  insert into public.audit_logs(actor_id, action, entity_type, entity_id, details)
  values (auth.uid(),'seller_domain_' || p_action,'seller',p_seller_id::text,
    jsonb_build_object('domain',v_domain,'status',v_status,'dns_verified',coalesce(p_dns_verified,false)));
  return jsonb_build_object('ok',true,'domain',v_domain,'status',v_status);
end;
$function$;
revoke all on function private.admin_review_seller_domain(uuid,text,boolean) from public, anon, authenticated;

create or replace function public.admin_review_seller_domain(
  p_seller_id uuid, p_action text, p_dns_verified boolean default false
)
returns jsonb language sql security invoker set search_path = ''
as $function$
  select private.admin_review_seller_domain(p_seller_id,p_action,p_dns_verified);
$function$;
revoke all on function public.admin_review_seller_domain(uuid,text,boolean) from public, anon;
grant execute on function public.admin_review_seller_domain(uuid,text,boolean) to authenticated;
