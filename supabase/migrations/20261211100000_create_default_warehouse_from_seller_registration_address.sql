create or replace function private.create_default_seller_warehouse()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_phone text;
  v_warehouse_id uuid;
begin
  if nullif(btrim(coalesce(new.personal_address, '')), '') is null then
    return new;
  end if;

  select p.phone into v_phone
  from public.profiles p
  where p.id = new.seller_id;

  if not exists (
    select 1 from public.warehouses w where w.owner_id = new.seller_id
  ) then
    insert into public.warehouses (
      owner_id, name, address, province, city, district, village,
      postal_code, address_region_id, destination_code, phone, pic_name,
      kind, is_active
    ) values (
      new.seller_id, 'Gudang Utama', new.personal_address,
      new.personal_province, new.personal_city, new.personal_district,
      new.personal_village, new.personal_postal_code,
      new.personal_address_region_id, new.personal_destination_code,
      v_phone, new.full_name, 'gudang', true
    )
    returning id into v_warehouse_id;

    update public.products
    set warehouse_id = v_warehouse_id
    where owner_id = new.seller_id
      and coalesce(type, 'fisik') = 'fisik'
      and warehouse_id is null;
  end if;

  return new;
end;
$$;

revoke all on function private.create_default_seller_warehouse() from public, anon, authenticated;

drop trigger if exists seller_registration_create_default_warehouse
on public.seller_registration_details;

create trigger seller_registration_create_default_warehouse
after insert on public.seller_registration_details
for each row execute function private.create_default_seller_warehouse();

-- Backfill existing seller accounts that have a registration address but no warehouse.
do $$
declare
  r record;
  v_warehouse_id uuid;
begin
  for r in
    select s.*
    from public.seller_registration_details s
    where nullif(btrim(coalesce(s.personal_address, '')), '') is not null
      and not exists (
        select 1 from public.warehouses w where w.owner_id = s.seller_id
      )
  loop
    insert into public.warehouses (
      owner_id, name, address, province, city, district, village,
      postal_code, address_region_id, destination_code, phone, pic_name,
      kind, is_active
    )
    select r.seller_id, 'Gudang Utama', r.personal_address,
      r.personal_province, r.personal_city, r.personal_district,
      r.personal_village, r.personal_postal_code,
      r.personal_address_region_id, r.personal_destination_code,
      p.phone, r.full_name, 'gudang', true
    from public.profiles p
    where p.id = r.seller_id
    returning id into v_warehouse_id;

    update public.products
    set warehouse_id = v_warehouse_id
    where owner_id = r.seller_id
      and coalesce(type, 'fisik') = 'fisik'
      and warehouse_id is null;
  end loop;
end;
$$;