-- Keep privileged implementations in the private schema; expose only invoker wrappers.
create or replace function private.seller_save_dropship_resi(p_order_id uuid, p_storage_path text)
returns void
language plpgsql
security definer
set search_path = ''
as $function$
begin
 if auth.uid() is null then raise exception 'Silakan masuk kembali.'; end if;
 if p_storage_path is null or p_storage_path !~ ('^'||auth.uid()::text||'/[^/]+/[^/]+$') then
  raise exception 'Lokasi file resi tidak valid.';
 end if;
 if not exists(select 1 from storage.objects where bucket_id='dropship-resi' and name=p_storage_path) then
  raise exception 'File resi belum ditemukan di penyimpanan.';
 end if;
 update public.dropship_orders
 set marketplace_resi_url=p_storage_path,status='shipped'
 where id=p_order_id and seller_id=auth.uid() and status <> 'cancelled';
 if not found then raise exception 'Pesanan tidak ditemukan atau bukan milik akun Anda.'; end if;
end;
$function$;

revoke all on function private.seller_save_dropship_resi(uuid,text) from public, anon;
grant execute on function private.seller_save_dropship_resi(uuid,text) to authenticated;

create or replace function public.seller_save_dropship_resi(p_order_id uuid, p_storage_path text)
returns void
language sql
set search_path = ''
as $function$
 select private.seller_save_dropship_resi(p_order_id,p_storage_path);
$function$;
revoke all on function public.seller_save_dropship_resi(uuid,text) from public, anon;
grant execute on function public.seller_save_dropship_resi(uuid,text) to authenticated;

create or replace function public.admin_review_seller_domain(p_seller_id uuid, p_action text, p_dns_verified boolean default false)
returns jsonb
language sql
set search_path = ''
as $function$
 select private.admin_review_seller_domain(p_seller_id,p_action,p_dns_verified);
$function$;
revoke all on function public.admin_review_seller_domain(uuid,text,boolean) from public, anon;
grant execute on function public.admin_review_seller_domain(uuid,text,boolean) to authenticated;
grant execute on function private.admin_review_seller_domain(uuid,text,boolean) to authenticated;
