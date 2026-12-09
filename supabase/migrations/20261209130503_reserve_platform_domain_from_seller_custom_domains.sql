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
  if length(v_domain)>253 or v_domain !~ '^(?=.{1,253}$)([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$' or v_domain='trolionline.com' or v_domain like '%.trolionline.com' then raise exception 'invalid domain' using errcode='22023'; end if;
  perform set_config('app.allow_domain_request','on',true);
  update public.profiles set domain_type='custom',custom_domain=v_domain,domain_status='pending_dns' where id=v_user;
  if not found then raise exception 'seller profile not found'; end if;
  return jsonb_build_object('ok',true,'domain',v_domain,'status','pending_dns');
end;
$function$;
