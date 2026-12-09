create or replace function public.admin_review_seller_domain(
  p_seller_id uuid, p_action text, p_dns_verified boolean default false
)
returns jsonb language sql security definer set search_path = ''
as $function$
  select private.admin_review_seller_domain(p_seller_id,p_action,p_dns_verified);
$function$;
revoke all on function public.admin_review_seller_domain(uuid,text,boolean) from public, anon;
grant execute on function public.admin_review_seller_domain(uuid,text,boolean) to authenticated;
