-- Private seller registration details. Personal, business and bank data must never appear in public storefront projections.
create table if not exists public.seller_registration_details (
  seller_id uuid primary key references public.profiles(id) on delete cascade,
  full_name text not null check (char_length(trim(full_name)) between 2 and 120),
  personal_address text not null check (char_length(trim(personal_address)) between 8 and 500),
  business_name text not null check (char_length(trim(business_name)) between 2 and 160),
  business_type text not null check (char_length(trim(business_type)) between 2 and 80),
  business_address text not null check (char_length(trim(business_address)) between 8 and 500),
  bank_name text not null check (char_length(trim(bank_name)) between 2 and 80),
  bank_account_number text not null check (char_length(trim(bank_account_number)) between 6 and 40),
  bank_account_name text not null check (char_length(trim(bank_account_name)) between 2 and 120),
  updated_at timestamptz not null default now()
);

alter table public.seller_registration_details enable row level security;
revoke all on table public.seller_registration_details from public, anon, authenticated;
grant select, update on table public.seller_registration_details to authenticated;

drop policy if exists seller_registration_owner_read on public.seller_registration_details;
create policy seller_registration_owner_read on public.seller_registration_details
  for select to authenticated using (seller_id = (select auth.uid()));

drop policy if exists seller_registration_owner_revision_update on public.seller_registration_details;
create policy seller_registration_owner_revision_update on public.seller_registration_details
  for update to authenticated
  using (
    seller_id = (select auth.uid())
    and exists (
      select 1 from public.profiles p
      where p.id = (select auth.uid()) and p.seller_status = 'revision_required'
    )
  )
  with check (seller_id = (select auth.uid()));

drop policy if exists seller_registration_admin_all on public.seller_registration_details;
create policy seller_registration_admin_all on public.seller_registration_details
  for all to authenticated
  using ((select private.is_platform_admin()))
  with check ((select private.is_platform_admin()));

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path to ''
as $function$
declare
  v_name text;
  v_slug text;
  v_base text;
  v_suffix integer := 1;
  v_meta jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
begin
  if coalesce(v_meta->>'account_type','') <> 'seller' then
    return new;
  end if;

  v_name := coalesce(
    nullif(trim(v_meta->>'store_name'),''),
    'Toko ' || left(replace(new.id::text,'-',''),8)
  );
  v_base := trim(both '-' from regexp_replace(lower(v_name),'[^a-z0-9]+','-','g'));
  if v_base = '' then
    v_base := 'toko-' || left(replace(new.id::text,'-',''),8);
  end if;
  v_base := left(v_base,48);

  perform pg_catalog.pg_advisory_xact_lock(741202612);
  v_slug := v_base;
  while exists(select 1 from public.profiles where store_slug = v_slug) loop
    v_suffix := v_suffix + 1;
    v_slug := left(v_base,48-length('-'||v_suffix::text)) || '-' || v_suffix::text;
  end loop;

  insert into public.profiles(
    id,email,phone,store_name,store_slug,seller_status,membership_status,seller_submitted_at
  )
  values(
    new.id,new.email,nullif(v_meta->>'phone',''),
    v_name,v_slug,'submitted','awaiting_payment',now()
  )
  on conflict(id) do nothing;

  -- Older clients may still submit the minimal form; they can sign up, but
  -- the seller application remains incomplete until the private details exist.
  if nullif(trim(v_meta->>'full_name'),'') is not null then
    insert into public.seller_registration_details(
      seller_id,full_name,personal_address,business_name,business_type,
      business_address,bank_name,bank_account_number,bank_account_name
    )
    values(
      new.id,
      trim(v_meta->>'full_name'),
      trim(v_meta->>'personal_address'),
      trim(v_meta->>'business_name'),
      trim(v_meta->>'business_type'),
      trim(v_meta->>'business_address'),
      trim(v_meta->>'bank_name'),
      trim(v_meta->>'bank_account_number'),
      trim(v_meta->>'bank_account_name')
    )
    on conflict(seller_id) do update set
      full_name=excluded.full_name,
      personal_address=excluded.personal_address,
      business_name=excluded.business_name,
      business_type=excluded.business_type,
      business_address=excluded.business_address,
      bank_name=excluded.bank_name,
      bank_account_number=excluded.bank_account_number,
      bank_account_name=excluded.bank_account_name,
      updated_at=now();
  end if;
  return new;
end;
$function$;
