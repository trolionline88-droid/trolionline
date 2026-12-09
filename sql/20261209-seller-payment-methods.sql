create table if not exists public.seller_payment_methods (
  id uuid primary key default gen_random_uuid(),
  seller_id uuid not null references public.profiles(id) on delete cascade,
  method_type text not null check (method_type in ('bank','qris','ewallet')),
  label text not null check (char_length(label) between 1 and 80),
  provider_name text,
  account_number text,
  account_holder text,
  image_url text,
  is_active boolean not null default true,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint seller_payment_methods_details_check check (
    (method_type = 'bank' and coalesce(trim(provider_name),'') <> '' and coalesce(trim(account_number),'') <> '' and coalesce(trim(account_holder),'') <> '')
    or (method_type = 'qris' and coalesce(trim(image_url),'') <> '')
    or (method_type = 'ewallet' and coalesce(trim(provider_name),'') <> '' and coalesce(trim(account_number),'') <> '')
  )
);
create index if not exists seller_payment_methods_seller_sort_idx on public.seller_payment_methods(seller_id, sort_order, created_at);
alter table public.seller_payment_methods enable row level security;
drop policy if exists seller_payment_methods_owner_all on public.seller_payment_methods;
create policy seller_payment_methods_owner_all on public.seller_payment_methods for all to authenticated using ((select auth.uid()) = seller_id) with check ((select auth.uid()) = seller_id);
grant select, insert, update, delete on public.seller_payment_methods to authenticated;
alter table public.orders add column if not exists payment_method_id uuid, add column if not exists payment_method_snapshot jsonb not null default '{}'::jsonb;
insert into public.seller_payment_methods (seller_id,method_type,label,provider_name,account_number,account_holder,sort_order)
select p.id,'bank',coalesce(nullif(trim(p.bank_name),''),'Rekening bank'),p.bank_name,p.bank_account_number,p.bank_account_name,0
from public.profiles p
where coalesce(trim(p.bank_name),'')<>'' and coalesce(trim(p.bank_account_number),'')<>'' and coalesce(trim(p.bank_account_name),'')<>''
and not exists(select 1 from public.seller_payment_methods m where m.seller_id=p.id and m.method_type='bank' and m.provider_name=p.bank_name and m.account_number=p.bank_account_number);
insert into public.seller_payment_methods (seller_id,method_type,label,image_url,sort_order)
select p.id,'qris','QRIS',p.qris_url,1 from public.profiles p where coalesce(trim(p.qris_url),'')<>''
and not exists(select 1 from public.seller_payment_methods m where m.seller_id=p.id and m.method_type='qris' and m.image_url=p.qris_url);
create unique index if not exists profiles_custom_domain_unique_idx on public.profiles (lower(custom_domain)) where domain_type = 'custom' and custom_domain is not null;
