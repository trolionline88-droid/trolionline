create or replace function public.guard_profile_privileged_fields()
returns trigger language plpgsql set search_path=''
as $function$
begin
  if tg_op='INSERT' then
    if auth.uid() is not null and auth.uid()=new.id and not private.is_platform_admin() then
      new.seller_status:='submitted'; new.seller_review_note:=null; new.seller_submitted_at:=now(); new.seller_approved_at:=null;
      new.membership_status:='awaiting_payment'; new.membership_expires_at:=null; new.trial_ends_at:=null; new.subscription_ends_at:=null;
      new.subscription_status:='trial'; new.membership_payment_proof_url:=null; new.membership_payment_submitted_at:=null;
      new.balance:=0; new.domain_status:='active';
    end if;
    return new;
  end if;
  if auth.uid()=old.id and not private.is_platform_admin() then
    new.id:=old.id; new.created_at:=old.created_at; new.store_slug:=old.store_slug;
    if current_setting('app.allow_domain_request',true) is distinct from 'on' then
      new.domain_type:=old.domain_type; new.custom_domain:=old.custom_domain; new.domain_status:=old.domain_status;
    end if;
    new.trial_ends_at:=old.trial_ends_at; new.subscription_ends_at:=old.subscription_ends_at; new.subscription_status:=old.subscription_status;
    new.balance:=old.balance; new.seller_status:=old.seller_status; new.seller_review_note:=old.seller_review_note;
    new.seller_submitted_at:=old.seller_submitted_at; new.seller_approved_at:=old.seller_approved_at;
    new.membership_status:=old.membership_status; new.membership_expires_at:=old.membership_expires_at;
    new.membership_payment_proof_url:=old.membership_payment_proof_url; new.membership_payment_submitted_at:=old.membership_payment_submitted_at;
  end if;
  return new;
end;
$function$;

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path=''
as $function$
declare
  v_name text; v_slug text; v_base text; v_suffix integer:=1; v_meta jsonb:=coalesce(new.raw_user_meta_data,'{}'::jsonb);
begin
  if coalesce(v_meta->>'account_type','')<>'seller' then return new; end if;
  v_name:=coalesce(nullif(trim(v_meta->>'store_name'),''),'Toko '||left(replace(new.id::text,'-',''),8));
  v_base:=trim(both '-' from regexp_replace(lower(v_name),'[^a-z0-9]+','-','g'));
  if v_base='' then v_base:='toko-'||left(replace(new.id::text,'-',''),8); end if;
  v_base:=left(v_base,48); perform pg_catalog.pg_advisory_xact_lock(741202612); v_slug:=v_base;
  while exists(select 1 from public.profiles where store_slug=v_slug) loop
    v_suffix:=v_suffix+1; v_slug:=left(v_base,48-length('-'||v_suffix::text))||'-'||v_suffix::text;
  end loop;
  insert into public.profiles(id,email,phone,store_name,store_slug,seller_status,seller_approved_at,membership_status,membership_expires_at,trial_ends_at,seller_submitted_at,domain_type,domain_status)
  values(new.id,new.email,nullif(v_meta->>'phone',''),v_name,v_slug,'submitted',null,'awaiting_payment',null,null,now(),'subdomain','active')
  on conflict(id) do nothing;
  if nullif(trim(v_meta->>'full_name'),'') is not null then
    insert into public.seller_registration_details(seller_id,full_name,personal_address,business_name,business_type,business_address,bank_name,bank_account_number,bank_account_name,personal_province,personal_city,personal_district,personal_village,personal_postal_code,personal_address_region_id,personal_destination_code)
    values(new.id,trim(v_meta->>'full_name'),trim(v_meta->>'personal_address'),trim(v_meta->>'business_name'),trim(v_meta->>'business_type'),null,trim(v_meta->>'bank_name'),trim(v_meta->>'bank_account_number'),trim(v_meta->>'bank_account_name'),nullif(v_meta->>'personal_province',''),nullif(v_meta->>'personal_city',''),nullif(v_meta->>'personal_district',''),nullif(v_meta->>'personal_village',''),nullif(v_meta->>'personal_postal_code',''),nullif(v_meta->>'personal_address_region_id',''),nullif(v_meta->>'personal_destination_code',''))
    on conflict(seller_id) do update set full_name=excluded.full_name,personal_address=excluded.personal_address,business_name=excluded.business_name,business_type=excluded.business_type,business_address=null,bank_name=excluded.bank_name,bank_account_number=excluded.bank_account_number,bank_account_name=excluded.bank_account_name,personal_province=excluded.personal_province,personal_city=excluded.personal_city,personal_district=excluded.personal_district,personal_village=excluded.personal_village,personal_postal_code=excluded.personal_postal_code,personal_address_region_id=excluded.personal_address_region_id,personal_destination_code=excluded.personal_destination_code,business_province=null,business_city=null,business_district=null,business_village=null,business_postal_code=null,business_address_region_id=null,business_destination_code=null,updated_at=now();
  end if;
  return new;
end;
$function$;

create or replace function public.seller_submit_custom_domain(p_domain text)
returns jsonb language plpgsql security definer set search_path=''
as $function$
declare v_user uuid:=auth.uid(); v_domain text;
begin
  if v_user is null then raise exception 'not authenticated' using errcode='42501'; end if;
  v_domain:=lower(trim(coalesce(p_domain,''))); v_domain:=regexp_replace(v_domain,'^https?://',''); v_domain:=regexp_replace(v_domain,'/+$',''); v_domain:=regexp_replace(v_domain,':\d+$','');
  if length(v_domain)>253 or v_domain !~ '^(?=.{1,253}$)([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$' or v_domain like '%.trolionline.com' then raise exception 'invalid domain' using errcode='22023'; end if;
  perform set_config('app.allow_domain_request','on',true);
  update public.profiles set domain_type='custom',custom_domain=v_domain,domain_status='pending_dns' where id=v_user;
  if not found then raise exception 'seller profile not found'; end if;
  return jsonb_build_object('ok',true,'domain',v_domain,'status','pending_dns');
end;
$function$;

create or replace function public.admin_review_seller_domain(p_seller_id uuid,p_status text)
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

revoke all on function public.seller_submit_custom_domain(text) from public,anon;
grant execute on function public.seller_submit_custom_domain(text) to authenticated;
revoke all on function public.admin_review_seller_domain(uuid,text) from public,anon;
grant execute on function public.admin_review_seller_domain(uuid,text) to authenticated;
