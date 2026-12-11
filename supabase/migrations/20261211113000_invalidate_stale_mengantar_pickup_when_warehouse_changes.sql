create or replace function private.invalidate_mengantar_pickup_on_warehouse_change()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if row(
    coalesce(new.name, ''),
    coalesce(new.address, ''),
    coalesce(new.province, ''),
    coalesce(new.city, ''),
    coalesce(new.district, ''),
    coalesce(new.village, ''),
    coalesce(new.postal_code, ''),
    coalesce(new.address_region_id, ''),
    coalesce(new.phone, ''),
    coalesce(new.pic_name, '')
  ) is distinct from row(
    coalesce(old.name, ''),
    coalesce(old.address, ''),
    coalesce(old.province, ''),
    coalesce(old.city, ''),
    coalesce(old.district, ''),
    coalesce(old.village, ''),
    coalesce(old.postal_code, ''),
    coalesce(old.address_region_id, ''),
    coalesce(old.phone, ''),
    coalesce(old.pic_name, '')
  ) then
    new.mengantar_address_id := null;
  end if;
  return new;
end;
$$;

revoke all on function private.invalidate_mengantar_pickup_on_warehouse_change() from public, anon, authenticated;

drop trigger if exists warehouses_invalidate_mengantar_pickup
on public.warehouses;

create trigger warehouses_invalidate_mengantar_pickup
before update of name, address, province, city, district, village, postal_code,
  address_region_id, phone, pic_name
on public.warehouses
for each row
execute function private.invalidate_mengantar_pickup_on_warehouse_change();
