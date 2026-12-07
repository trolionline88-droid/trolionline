begin;

create table if not exists public.dropship_categories (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(btrim(name)) between 2 and 80),
  slug text not null,
  description text,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index if not exists dropship_categories_slug_lower_unique on public.dropship_categories (lower(slug));
create index if not exists dropship_categories_active_name_idx on public.dropship_categories (is_active, name);
alter table public.dropship_categories enable row level security;
revoke all on public.dropship_categories from anon, public;
grant select, insert, update on public.dropship_categories to authenticated;
drop policy if exists dropship_categories_admin_select on public.dropship_categories;
drop policy if exists dropship_categories_admin_insert on public.dropship_categories;
drop policy if exists dropship_categories_admin_update on public.dropship_categories;
create policy dropship_categories_admin_select on public.dropship_categories for select to authenticated using ((select private.is_platform_admin()));
create policy dropship_categories_admin_insert on public.dropship_categories for insert to authenticated with check ((select private.is_platform_admin()));
create policy dropship_categories_admin_update on public.dropship_categories for update to authenticated using ((select private.is_platform_admin())) with check ((select private.is_platform_admin()));

alter table public.dropship_products
  add column if not exists sku text,
  add column if not exists category_id uuid,
  add column if not exists modal_price bigint not null default 0,
  add column if not exists sold_count integer not null default 0,
  add column if not exists weight_gram integer,
  add column if not exists dimension_length_cm numeric(10,2),
  add column if not exists dimension_width_cm numeric(10,2),
  add column if not exists dimension_height_cm numeric(10,2),
  add column if not exists image_url text,
  add column if not exists status text not null default 'active',
  add column if not exists updated_at timestamptz not null default now();

do $$
begin
  if not exists (select 1 from pg_constraint where conrelid='public.dropship_products'::regclass and conname='dropship_products_category_id_fkey') then
    alter table public.dropship_products add constraint dropship_products_category_id_fkey foreign key (category_id) references public.dropship_categories(id) on delete set null;
  end if;
  if not exists (select 1 from pg_constraint where conrelid='public.dropship_products'::regclass and conname='dropship_products_status_check') then
    alter table public.dropship_products add constraint dropship_products_status_check check (status in ('active','draft'));
  end if;
  if not exists (select 1 from pg_constraint where conrelid='public.dropship_products'::regclass and conname='dropship_products_nonnegative_metrics_check') then
    alter table public.dropship_products add constraint dropship_products_nonnegative_metrics_check check (sold_count >= 0 and (weight_gram is null or weight_gram > 0) and (dimension_length_cm is null or dimension_length_cm >= 0) and (dimension_width_cm is null or dimension_width_cm >= 0) and (dimension_height_cm is null or dimension_height_cm >= 0) and modal_price >= 0);
  end if;
end $$;

update public.dropship_products set status=case when coalesce(is_active,true) then 'active' else 'draft' end
where status is distinct from case when coalesce(is_active,true) then 'active' else 'draft' end;
create unique index if not exists dropship_products_sku_unique on public.dropship_products (sku) where sku is not null and btrim(sku)<>'';
create index if not exists dropship_products_category_active_idx on public.dropship_products (category_id,is_active);

create or replace function private.prepare_dropship_product_catalog_fields()
returns trigger language plpgsql set search_path=''
as $$
begin
  if new.sku is null or btrim(new.sku)='' then new.sku := 'MD-' || upper(substr(replace(gen_random_uuid()::text,'-',''),1,10)); end if;
  if tg_op='INSERT' then
    new.status := coalesce(new.status, case when coalesce(new.is_active,true) then 'active' else 'draft' end);
    new.is_active := (new.status='active');
  else
    if new.status is distinct from old.status and new.is_active is not distinct from old.is_active then new.is_active := (new.status='active');
    else new.status := case when coalesce(new.is_active,true) then 'active' else 'draft' end;
    end if;
  end if;
  new.updated_at := now();
  return new;
end;
$$;
drop trigger if exists dropship_products_prepare_catalog_fields on public.dropship_products;
create trigger dropship_products_prepare_catalog_fields before insert or update on public.dropship_products for each row execute function private.prepare_dropship_product_catalog_fields();
revoke all on function private.prepare_dropship_product_catalog_fields() from public, anon, authenticated;

alter table public.warehouses add column if not exists shipping_expedition text, add column if not exists shipping_notes text, add column if not exists cutoff_time time;
create unique index if not exists warehouses_supplier_code_unique on public.warehouses (code) where kind='supplier' and owner_id is null and code is not null and btrim(code)<>'';

create or replace function private.prepare_supplier_warehouse_code()
returns trigger language plpgsql set search_path=''
as $$
begin
  if new.kind='supplier' and new.owner_id is null and (new.code is null or btrim(new.code)='') then new.code := 'SUP-' || upper(substr(replace(gen_random_uuid()::text,'-',''),1,10)); end if;
  return new;
end;
$$;
drop trigger if exists supplier_warehouse_code_before_insert on public.warehouses;
create trigger supplier_warehouse_code_before_insert before insert on public.warehouses for each row execute function private.prepare_supplier_warehouse_code();
revoke all on function private.prepare_supplier_warehouse_code() from public, anon, authenticated;

create or replace function private.audit_admin_catalog_change()
returns trigger language plpgsql security definer set search_path=''
as $$
declare v_row jsonb; v_id text; v_name text; v_active boolean;
begin
  if tg_op='DELETE' then v_row:=to_jsonb(old); else v_row:=to_jsonb(new); end if;
  v_id:=coalesce(v_row->>'id',''); v_name:=coalesce(v_row->>'name','');
  if v_row ? 'is_active' then v_active:=(v_row->>'is_active')::boolean; else v_active:=null; end if;
  insert into public.audit_logs(actor_id,action,entity_type,entity_id,details)
  values (auth.uid(),'admin_catalog_'||lower(tg_op),tg_table_name,v_id,jsonb_build_object('operation',tg_op,'name',v_name,'is_active',v_active));
  if tg_op='DELETE' then return old; else return new; end if;
end;
$$;
revoke all on function private.audit_admin_catalog_change() from public, anon, authenticated;
drop trigger if exists audit_dropship_products_changes on public.dropship_products;
create trigger audit_dropship_products_changes after insert or update or delete on public.dropship_products for each row execute function private.audit_admin_catalog_change();
drop trigger if exists audit_dropship_categories_changes on public.dropship_categories;
create trigger audit_dropship_categories_changes after insert or update or delete on public.dropship_categories for each row execute function private.audit_admin_catalog_change();
drop trigger if exists audit_supplier_warehouse_changes on public.warehouses;
create trigger audit_supplier_warehouse_changes after insert or update or delete on public.warehouses for each row execute function private.audit_admin_catalog_change();

commit;