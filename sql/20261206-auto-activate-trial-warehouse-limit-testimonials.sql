-- Current membership policy: immediate account activation with a one-time 30-day trial.
-- New seller profile creation is handled by public.handle_new_user().
-- The trial starts at signup; membership_expires_at and trial_ends_at are both set to now() + 30 days.
-- After expiry, public storefront and checkout routes reject the store until a verified membership payment extends the term.
-- The single recurring membership price is Rp49,000 per 30 days.

update public.platform_settings
set membership_price_regular=49000,
    membership_price_promo=49000,
    membership_promo_enabled=false,
    updated_at=now()
where id=1;

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path=''
as $function$
declare
  v_name text;
  v_slug text;
  v_base text;
  v_suffix integer := 1;
  v_meta jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
begin
  if coalesce(v_meta->>'account_type','') <> 'seller' then return new; end if;
  v_name := coalesce(nullif(trim(v_meta->>'store_name'),''),'Toko '||left(replace(new.id::text,'-',''),8));
  v_base := trim(both '-' from regexp_replace(lower(v_name),'[^a-z0-9]+','-','g'));
  if v_base='' then v_base:='toko-'||left(replace(new.id::text,'-',''),8); end if;
  v_base:=left(v_base,48);
  perform pg_catalog.pg_advisory_xact_lock(741202612);
  v_slug:=v_base;
  while exists(select 1 from public.profiles where store_slug=v_slug) loop
    v_suffix:=v_suffix+1;
    v_slug:=left(v_base,48-length('-'||v_suffix::text))||'-'||v_suffix::text;
  end loop;
  insert into public.profiles(id,email,phone,store_name,store_slug,seller_status,membership_status,seller_submitted_at,seller_approved_at,membership_expires_at,trial_ends_at,subscription_ends_at,subscription_status)
  values(new.id,new.email,nullif(v_meta->>'phone',''),v_name,v_slug,'active','active',now(),now(),now()+interval '30 days',now()+interval '30 days',now()+interval '30 days','trial')
  on conflict(id) do nothing;
  if nullif(trim(v_meta->>'full_name'),'') is not null then
    insert into public.seller_registration_details(seller_id,full_name,personal_address,business_name,business_type,business_address,bank_name,bank_account_number,bank_account_name)
    values(new.id,trim(v_meta->>'full_name'),trim(v_meta->>'personal_address'),trim(v_meta->>'business_name'),trim(v_meta->>'business_type'),trim(v_meta->>'business_address'),trim(v_meta->>'bank_name'),trim(v_meta->>'bank_account_number'),trim(v_meta->>'bank_account_name'))
    on conflict(seller_id) do update set full_name=excluded.full_name,personal_address=excluded.personal_address,business_name=excluded.business_name,business_type=excluded.business_type,business_address=excluded.business_address,bank_name=excluded.bank_name,bank_account_number=excluded.bank_account_number,bank_account_name=excluded.bank_account_name,updated_at=now();
  end if;
  return new;
end;
$function$;

create or replace function public.guard_profile_privileged_fields()
returns trigger
language plpgsql
set search_path=''
as $function$
begin
  if tg_op='INSERT' then
    if auth.uid() is not null and auth.uid()=new.id and not private.is_platform_admin() then
      new.seller_status:='active';
      new.seller_review_note:=null;
      new.seller_submitted_at:=now();
      new.seller_approved_at:=now();
      new.membership_status:='active';
      new.membership_expires_at:=now()+interval '30 days';
      new.trial_ends_at:=now()+interval '30 days';
      new.subscription_ends_at:=now()+interval '30 days';
      new.subscription_status:='trial';
      new.membership_payment_proof_url:=null;
      new.membership_payment_submitted_at:=null;
      new.balance:=0;
      new.domain_status:='active';
    end if;
    return new;
  end if;
  if auth.uid()=old.id and not private.is_platform_admin() then
    new.id:=old.id;
    new.created_at:=old.created_at;
    new.store_slug:=old.store_slug;
    new.domain_type:=old.domain_type;
    new.custom_domain:=old.custom_domain;
    new.domain_status:=old.domain_status;
    new.trial_ends_at:=old.trial_ends_at;
    new.subscription_ends_at:=old.subscription_ends_at;
    new.subscription_status:=old.subscription_status;
    new.balance:=old.balance;
    new.seller_status:=old.seller_status;
    new.seller_review_note:=old.seller_review_note;
    new.seller_submitted_at:=old.seller_submitted_at;
    new.seller_approved_at:=old.seller_approved_at;
    new.membership_status:=old.membership_status;
    new.membership_expires_at:=old.membership_expires_at;
    new.membership_payment_proof_url:=old.membership_payment_proof_url;
    new.membership_payment_submitted_at:=old.membership_payment_submitted_at;
  end if;
  return new;
end;
$function$;

-- Enforce no more than five warehouses per seller.
create or replace function private.enforce_warehouse_limit()
returns trigger
language plpgsql
security definer
set search_path=''
as $function$
declare v_count integer; v_status text; v_membership text; v_expiry timestamptz;
begin
  if new.owner_id is null then raise exception 'warehouse owner is required'; end if;
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(new.owner_id::text,0));
  if tg_op='UPDATE' and old.owner_id is not distinct from new.owner_id then return new; end if;
  select seller_status,membership_status,membership_expires_at into v_status,v_membership,v_expiry
  from public.profiles where id=new.owner_id for update;
  if not found or v_status<>'active' or v_membership<>'active' or v_expiry is null or v_expiry<=now() then
    raise exception 'active membership required';
  end if;
  select count(*) into v_count from public.warehouses where owner_id=new.owner_id;
  if v_count>=5 then raise exception 'maximum 5 warehouses per seller'; end if;
  return new;
end;
$function$;
drop trigger if exists warehouses_max_five_guard on public.warehouses;
create trigger warehouses_max_five_guard before insert or update of owner_id on public.warehouses
for each row execute function private.enforce_warehouse_limit();

-- Admin-managed testimonials, publicly readable only after publication.
create table if not exists public.platform_testimonials (
  id uuid primary key default gen_random_uuid(),
  author_name text not null check (char_length(trim(author_name)) between 2 and 100),
  business_name text check (business_name is null or char_length(trim(business_name)) <= 120),
  quote text not null check (char_length(trim(quote)) between 12 and 700),
  is_published boolean not null default false,
  display_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.platform_testimonials enable row level security;
revoke all on public.platform_testimonials from anon,authenticated;
grant select on public.platform_testimonials to anon,authenticated;
grant insert,update,delete on public.platform_testimonials to authenticated;
drop policy if exists platform_testimonials_public_read on public.platform_testimonials;
create policy platform_testimonials_public_read on public.platform_testimonials for select to anon,authenticated using (is_published=true);
drop policy if exists platform_testimonials_admin_all on public.platform_testimonials;
create policy platform_testimonials_admin_all on public.platform_testimonials for all to authenticated using (private.is_platform_admin()) with check (private.is_platform_admin());
create index if not exists platform_testimonials_public_order_idx on public.platform_testimonials(is_published,display_order,created_at desc);
