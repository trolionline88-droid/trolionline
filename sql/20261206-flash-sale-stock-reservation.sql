-- Atomically reserve limited Flash Sale quota together with normal product stock.
alter table public.order_stock_reservations
  add column if not exists flash_promo_id uuid references public.promos(id) on delete set null;

create index if not exists order_stock_reservations_flash_promo_idx
  on public.order_stock_reservations(flash_promo_id, expires_at)
  where flash_promo_id is not null and released_at is null;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'promos_flash_sale_configuration_check'
      and conrelid = 'public.promos'::regclass
  ) then
    alter table public.promos
      add constraint promos_flash_sale_configuration_check
      check (
        kind <> 'flash_sale'
        or (
          coalesce(cardinality(product_ids), 0) > 0
          and flash_start is not null
          and flash_end is not null
          and flash_end > flash_start
          and flash_stock between 1 and 1000000
        )
      ) not valid;
  end if;
end $$;

alter table public.promos validate constraint promos_flash_sale_configuration_check;

create or replace function public.reserve_order_stock(p_order_id uuid)
returns jsonb
language plpgsql
security definer
set search_path to ''
as $function$
declare
  v_order public.orders%rowtype;
  v_item jsonb;
  v_product public.products%rowtype;
  v_promo public.promos%rowtype;
  v_reserved bigint;
  v_flash_reserved bigint;
  v_quantity integer;
  v_flash_promo_id uuid;
begin
  if coalesce(auth.jwt()->>'role','') <> 'service_role' then
    raise exception 'not authorized' using errcode='42501';
  end if;

  select * into v_order
  from public.orders
  where id=p_order_id
  for update;

  if not found then raise exception 'order not found'; end if;
  if v_order.status <> 'awaiting_shipping_quote' then
    raise exception 'order is not reservable';
  end if;
  if exists(select 1 from public.order_stock_reservations where order_id=p_order_id) then
    raise exception 'stock already reserved';
  end if;

  for v_item in
    select value
    from jsonb_array_elements(v_order.items)
    order by value->>'product_id'
  loop
    v_quantity := (v_item->>'quantity')::integer;
    if v_quantity is null or v_quantity < 1 then
      raise exception 'invalid order quantity';
    end if;

    select * into v_product
    from public.products
    where id=(v_item->>'product_id')::uuid
      and owner_id=v_order.store_id
      and is_active=true
    for update;

    if not found then raise exception 'product unavailable'; end if;

    select coalesce(sum(quantity),0) into v_reserved
    from public.order_stock_reservations
    where product_id=v_product.id
      and released_at is null
      and consumed_at is null
      and expires_at>now();

    if coalesce(v_product.stock,0)-v_reserved < v_quantity then
      raise exception 'insufficient available stock';
    end if;

    v_flash_promo_id := nullif(v_item->>'flash_promo_id','')::uuid;
    if v_flash_promo_id is not null then
      select * into v_promo
      from public.promos
      where id=v_flash_promo_id
        and owner_id=v_order.store_id
        and kind='flash_sale'
        and is_active=true
      for update;

      if not found
        or v_promo.flash_start is null
        or v_promo.flash_end is null
        or v_promo.flash_start>now()
        or v_promo.flash_end<=now()
        or not (v_product.id = any(coalesce(v_promo.product_ids, array[]::uuid[])))
      then
        raise exception 'flash sale is no longer available';
      end if;

      select coalesce(sum(quantity),0) into v_flash_reserved
      from public.order_stock_reservations
      where flash_promo_id=v_flash_promo_id
        and (
          consumed_at is not null
          or (released_at is null and expires_at>now())
        );

      if v_flash_reserved + v_quantity > v_promo.flash_stock then
        raise exception 'flash sale quota exhausted';
      end if;
    end if;

    insert into public.order_stock_reservations(
      order_id,product_id,quantity,expires_at,flash_promo_id
    )
    values(
      p_order_id,v_product.id,v_quantity,now()+interval '48 hours',v_flash_promo_id
    );
  end loop;

  return jsonb_build_object('ok',true,'expires_at',now()+interval '48 hours');
end;
$function$;

revoke execute on function public.reserve_order_stock(uuid) from public, anon, authenticated;
grant execute on function public.reserve_order_stock(uuid) to service_role;
