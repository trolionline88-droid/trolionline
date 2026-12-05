do $$
begin
  if not exists (select 1 from pg_constraint where conname='promos_code_format_check' and conrelid='public.promos'::regclass) then
    alter table public.promos add constraint promos_code_format_check check (code is null or code ~ '^[A-Z0-9_-]{3,32}$') not valid;
  end if;
  if not exists (select 1 from pg_constraint where conname='promos_kind_check' and conrelid='public.promos'::regclass) then
    alter table public.promos add constraint promos_kind_check check (kind in ('kupon','diskon','flash_sale')) not valid;
  end if;
  if not exists (select 1 from pg_constraint where conname='promos_coupon_code_required_check' and conrelid='public.promos'::regclass) then
    alter table public.promos add constraint promos_coupon_code_required_check check (kind <> 'kupon' or code is not null) not valid;
  end if;
  if not exists (select 1 from pg_constraint where conname='promos_discount_code_null_check' and conrelid='public.promos'::regclass) then
    alter table public.promos add constraint promos_discount_code_null_check check (kind <> 'diskon' or code is null) not valid;
  end if;
end $$;
alter table public.promos validate constraint promos_code_format_check;
alter table public.promos validate constraint promos_kind_check;
alter table public.promos validate constraint promos_coupon_code_required_check;
alter table public.promos validate constraint promos_discount_code_null_check;
