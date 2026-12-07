-- Structured Indonesian address fields from Mengantar address catalog.
ALTER TABLE public.seller_registration_details
  ADD COLUMN IF NOT EXISTS personal_province text,
  ADD COLUMN IF NOT EXISTS personal_city text,
  ADD COLUMN IF NOT EXISTS personal_district text,
  ADD COLUMN IF NOT EXISTS personal_village text,
  ADD COLUMN IF NOT EXISTS personal_postal_code text,
  ADD COLUMN IF NOT EXISTS personal_address_region_id text,
  ADD COLUMN IF NOT EXISTS personal_destination_code text,
  ADD COLUMN IF NOT EXISTS business_province text,
  ADD COLUMN IF NOT EXISTS business_city text,
  ADD COLUMN IF NOT EXISTS business_district text,
  ADD COLUMN IF NOT EXISTS business_village text,
  ADD COLUMN IF NOT EXISTS business_postal_code text,
  ADD COLUMN IF NOT EXISTS business_address_region_id text,
  ADD COLUMN IF NOT EXISTS business_destination_code text;

ALTER TABLE public.warehouses
  ADD COLUMN IF NOT EXISTS address_region_id text,
  ADD COLUMN IF NOT EXISTS destination_code text;

ALTER TABLE public.orders
  ADD COLUMN IF NOT EXISTS buyer_province text,
  ADD COLUMN IF NOT EXISTS buyer_city text,
  ADD COLUMN IF NOT EXISTS buyer_district text,
  ADD COLUMN IF NOT EXISTS buyer_village text,
  ADD COLUMN IF NOT EXISTS buyer_postal_code text,
  ADD COLUMN IF NOT EXISTS buyer_address_region_id text,
  ADD COLUMN IF NOT EXISTS buyer_destination_code text;

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE
  v_name text;
  v_slug text;
  v_base text;
  v_suffix integer := 1;
  v_meta jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
BEGIN
  IF coalesce(v_meta->>'account_type','') <> 'seller' THEN RETURN new; END IF;
  v_name := coalesce(nullif(trim(v_meta->>'store_name'),''),'Toko ' || left(replace(new.id::text,'-',''),8));
  v_base := trim(both '-' from regexp_replace(lower(v_name),'[^a-z0-9]+','-','g'));
  IF v_base = '' THEN v_base := 'toko-' || left(replace(new.id::text,'-',''),8); END IF;
  v_base := left(v_base,48);
  PERFORM pg_catalog.pg_advisory_xact_lock(741202612);
  v_slug := v_base;
  WHILE exists(select 1 from public.profiles where store_slug = v_slug) LOOP
    v_suffix := v_suffix + 1;
    v_slug := left(v_base,48-length('-'||v_suffix::text)) || '-' || v_suffix::text;
  END LOOP;
  INSERT INTO public.profiles(id,email,phone,store_name,store_slug,seller_status,membership_status,seller_submitted_at)
  VALUES(new.id,new.email,nullif(v_meta->>'phone',''),v_name,v_slug,'submitted','awaiting_payment',now())
  ON CONFLICT(id) DO NOTHING;

  IF nullif(trim(v_meta->>'full_name'),'') IS NOT NULL THEN
    INSERT INTO public.seller_registration_details(
      seller_id,full_name,personal_address,business_name,business_type,business_address,
      bank_name,bank_account_number,bank_account_name,
      personal_province,personal_city,personal_district,personal_village,personal_postal_code,personal_address_region_id,personal_destination_code,
      business_province,business_city,business_district,business_village,business_postal_code,business_address_region_id,business_destination_code
    ) VALUES (
      new.id,trim(v_meta->>'full_name'),trim(v_meta->>'personal_address'),
      trim(v_meta->>'business_name'),trim(v_meta->>'business_type'),trim(v_meta->>'business_address'),
      trim(v_meta->>'bank_name'),trim(v_meta->>'bank_account_number'),trim(v_meta->>'bank_account_name'),
      nullif(v_meta->>'personal_province',''),nullif(v_meta->>'personal_city',''),nullif(v_meta->>'personal_district',''),nullif(v_meta->>'personal_village',''),nullif(v_meta->>'personal_postal_code',''),nullif(v_meta->>'personal_address_region_id',''),nullif(v_meta->>'personal_destination_code',''),
      nullif(v_meta->>'business_province',''),nullif(v_meta->>'business_city',''),nullif(v_meta->>'business_district',''),nullif(v_meta->>'business_village',''),nullif(v_meta->>'business_postal_code',''),nullif(v_meta->>'business_address_region_id',''),nullif(v_meta->>'business_destination_code','')
    )
    ON CONFLICT(seller_id) DO UPDATE SET
      full_name=excluded.full_name,personal_address=excluded.personal_address,business_name=excluded.business_name,
      business_type=excluded.business_type,business_address=excluded.business_address,bank_name=excluded.bank_name,
      bank_account_number=excluded.bank_account_number,bank_account_name=excluded.bank_account_name,
      personal_province=excluded.personal_province,personal_city=excluded.personal_city,personal_district=excluded.personal_district,
      personal_village=excluded.personal_village,personal_postal_code=excluded.personal_postal_code,
      personal_address_region_id=excluded.personal_address_region_id,personal_destination_code=excluded.personal_destination_code,
      business_province=excluded.business_province,business_city=excluded.business_city,business_district=excluded.business_district,
      business_village=excluded.business_village,business_postal_code=excluded.business_postal_code,
      business_address_region_id=excluded.business_address_region_id,business_destination_code=excluded.business_destination_code,
      updated_at=now();
  END IF;
  RETURN new;
END;
$function$;

COMMENT ON COLUMN public.orders.shipping_address IS 'Structured recipient address JSON including province, city, district, village, postal code, Mengantar address id and destination code.';
