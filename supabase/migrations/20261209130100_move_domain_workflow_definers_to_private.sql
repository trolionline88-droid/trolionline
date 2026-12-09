create or replace function private.seller_submit_custom_domain(p_domain text)
returns jsonb language plpgsql security definer set search_path=''
as $function$
declare v_user uuid:=auth.uid(); v_domain text;
begin
  if v_user is null then raise exception 'not authenticated' using errcode='42501'; end if;
  if p_domain is null or trim(p_domain)='' then
    perform set_config('app.allow_domain_request','on',true);
    update public.profiles set domain_type='subdomain',custom_domain=null,domain_status='active' where id=v_user;
    if not found then raise exception 'seller profile not found'; end if;
    return jsonb_build_object('ok',true,'status','active','type','subdomain');
  end if;
  v_domain:=lower(trim(p_domain)); v_domain:=regexp_replace(v_domain,'^https?://',''); v_domain:=regexp_replace(v_domain,'/+$',''); v_domain:=regexp_replace(v_domain,':\d+$','');
  if length(v_domain)>253 or v_domain !~ '^(?=.{1,253}$)([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$' or v_domain like '%.trolionline.com' then raise exception 'invalid domain' using errcode='22023'; end if;
  perform set_config('app.allow_domain_request','on',true);
  update public.profiles set domain_type='custom',custom_domain=v_domain,domain_status='pending_dns' where id=v_user;
  if not found then raise exception 'seller profile not found'; end if;
  return jsonb_build_object('ok',true,'domain',v_domain,'status','pending_dns');
end;
$function$;

create or replace function private.admin_review_seller_domain(p_seller_id uuid,p_status text)
returns jsonb language plpgsql security definer set search_path=''
as $function$
declare v_domain text;
begin
  if auth.uid() is null or not private.is_platform_admin() then raise exception 'not authorized' using errcode='42501'; end if;
  if p_status not in ('active','pending_dns','rejected') then raise exception 'invalid domain status' using errcode='22023'; end if;
  update public.profiles set domain_status=p_status where id=p_seller_id and domain_type='custom' and custom_domain is not null returning custom_domain into v_domain;
  if not found then raise exception 'custom domain request not found'; end if;
  return jsonb_build_object('ok',true,'domain',v_domain,'status',p_status);
end;
$function$;
revoke all on function private.seller_submit_custom_domain(text) from public,anon;
grant execute on function private.seller_submit_custom_domain(text) to authenticated;
revoke all on function private.admin_review_seller_domain(uuid,text) from public,anon;
grant execute on function private.admin_review_seller_domain(uuid,text) to authenticated;
create or replace function public.seller_submit_custom_domain(p_domain text)
returns jsonb language sql set search_path='' as $function$ select private.seller_submit_custom_domain(p_domain); $function$;
create or replace function public.admin_review_seller_domain(p_seller_id uuid,p_status text)
returns jsonb language sql set search_path='' as $function$ select private.admin_review_seller_domain(p_seller_id,p_status); $function$;
revoke all on function public.seller_submit_custom_domain(text) from public,anon;
grant execute on function public.seller_submit_custom_domain(text) to authenticated;
revoke all on function public.admin_review_seller_domain(uuid,text) from public,anon;
grant execute on function public.admin_review_seller_domain(uuid,text) to authenticated;
