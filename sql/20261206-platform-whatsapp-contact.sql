begin;
alter table public.platform_settings add column if not exists support_whatsapp text;
alter table public.public_platform_settings add column if not exists support_whatsapp text;

create or replace function private.sync_public_platform_settings()
returns trigger language plpgsql security definer set search_path=''
as $function$
begin
 insert into public.public_platform_settings(id,couriers,admin_bank_accounts,admin_qris_url,admin_wallets,min_withdraw,
  membership_price_regular,membership_price_promo,membership_promo_enabled,support_whatsapp,updated_at)
 values(new.id,new.couriers,new.admin_bank_accounts,new.admin_qris_url,new.admin_wallets,new.min_withdraw,
  new.membership_price_regular,new.membership_price_promo,new.membership_promo_enabled,new.support_whatsapp,now())
 on conflict(id) do update set couriers=excluded.couriers,admin_bank_accounts=excluded.admin_bank_accounts,
  admin_qris_url=excluded.admin_qris_url,admin_wallets=excluded.admin_wallets,min_withdraw=excluded.min_withdraw,
  membership_price_regular=excluded.membership_price_regular,membership_price_promo=excluded.membership_price_promo,
  membership_promo_enabled=excluded.membership_promo_enabled,support_whatsapp=excluded.support_whatsapp,updated_at=now();
 return new;
end;$function$;

drop function if exists public.admin_update_platform_settings(bigint,bigint,boolean,jsonb,text,bigint);
create function public.admin_update_platform_settings(p_membership_price_regular bigint,p_membership_price_promo bigint,
 p_membership_promo_enabled boolean,p_admin_bank_accounts jsonb,p_admin_qris_url text default null,
 p_min_withdraw bigint default 50000,p_support_whatsapp text default null)
returns jsonb language plpgsql security definer set search_path=''
as $function$
declare v_whatsapp text:=regexp_replace(coalesce(p_support_whatsapp,''),'[^0-9]','','g');
begin
 if auth.uid() is null or not private.is_platform_admin() then raise exception 'not authorized' using errcode='42501'; end if;
 if p_membership_price_regular is null or p_membership_price_regular<1 or p_membership_price_regular>1000000000 then raise exception 'invalid regular membership price'; end if;
 if p_membership_price_promo is null or p_membership_price_promo<1 or p_membership_price_promo>p_membership_price_regular then raise exception 'invalid promotional membership price'; end if;
 if jsonb_typeof(p_admin_bank_accounts)<>'array' or jsonb_array_length(p_admin_bank_accounts)>10 then raise exception 'invalid bank accounts'; end if;
 if p_min_withdraw is null or p_min_withdraw<0 or p_min_withdraw>1000000000 then raise exception 'invalid minimum withdrawal'; end if;
 if v_whatsapp<>'' and (length(v_whatsapp)<8 or length(v_whatsapp)>15) then raise exception 'invalid support whatsapp'; end if;
 update public.platform_settings set membership_price_regular=p_membership_price_regular,membership_price_promo=p_membership_price_promo,
  membership_promo_enabled=p_membership_promo_enabled,admin_bank_accounts=p_admin_bank_accounts,
  admin_qris_url=nullif(trim(coalesce(p_admin_qris_url,'')),''),min_withdraw=p_min_withdraw,
  support_whatsapp=nullif(v_whatsapp,''),updated_at=now() where id=1;
 insert into public.audit_logs(actor_id,action,entity_type,entity_id,details)
 values(auth.uid(),'platform_settings_updated','platform_settings','1',jsonb_build_object(
  'membership_price_regular',p_membership_price_regular,'membership_price_promo',p_membership_price_promo,
  'membership_promo_enabled',p_membership_promo_enabled,'bank_account_count',jsonb_array_length(p_admin_bank_accounts),
  'min_withdraw',p_min_withdraw,'support_whatsapp_configured',v_whatsapp<>''));
 return jsonb_build_object('ok',true);
end;$function$;
revoke all on function public.admin_update_platform_settings(bigint,bigint,boolean,jsonb,text,bigint,text) from public,anon;
grant execute on function public.admin_update_platform_settings(bigint,bigint,boolean,jsonb,text,bigint,text) to authenticated;
commit;