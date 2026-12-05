do $$
begin
  if not exists (select 1 from pg_constraint where conname='promos_discount_value_safe_integer_check' and conrelid='public.promos'::regclass) then
    alter table public.promos add constraint promos_discount_value_safe_integer_check check (discount_value between 1 and 9007199254740991) not valid;
  end if;
  if not exists (select 1 from pg_constraint where conname='promos_minimum_order_safe_integer_check' and conrelid='public.promos'::regclass) then
    alter table public.promos add constraint promos_minimum_order_safe_integer_check check (minimum_order between 0 and 9007199254740991) not valid;
  end if;
  if not exists (select 1 from pg_constraint where conname='promos_max_discount_safe_integer_check' and conrelid='public.promos'::regclass) then
    alter table public.promos add constraint promos_max_discount_safe_integer_check check (max_discount is null or max_discount between 1 and 9007199254740991) not valid;
  end if;
end $$;
alter table public.promos validate constraint promos_discount_value_safe_integer_check;
alter table public.promos validate constraint promos_minimum_order_safe_integer_check;
alter table public.promos validate constraint promos_max_discount_safe_integer_check;
