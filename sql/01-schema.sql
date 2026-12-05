-- TroliOnline.com - Supabase Schema
-- Jalankan di Supabase > SQL Editor > New Query > Paste > Run
-- Urutan penting: extension dulu, baru tabel

create extension if not exists "pgcrypto";

-- 1. PROFILES / MEMBER (1 user = 1 toko)
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text unique not null,
  phone text, -- format 08xx
  store_name text not null,
  store_slug text unique not null, -- tokoa
  domain_type text default 'subdomain', -- subdomain / custom
  custom_domain text,
  domain_status text default 'active', -- active / pending_dns / rejected
  trial_ends_at timestamptz,
  subscription_ends_at timestamptz,
  subscription_status text default 'trial', -- trial / active / expired
  balance bigint default 0,
  bank_name text,
  bank_account_number text,
  bank_account_name text,
  qris_url text,
  created_at timestamptz default now()
);
alter table public.profiles enable row level security;
create policy "Seller hanya lihat profil sendiri" on public.profiles for all using (auth.uid() = id);

-- 2. PRODUCTS
create table if not exists public.products (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid references public.profiles(id) on delete cascade not null,
  type text default 'fisik', -- fisik / digital
  name text not null,
  category text,
  sku text not null,
  description text,
  price bigint not null default 0,
  modal_price bigint default 0,
  reseller_price bigint,
  reseller_min_qty int default 5,
  stock int default 0,
  sold_count int default 0,
  rating numeric(3,2) default 0, -- otomatis, jangan isi manual
  volume_p text, volume_l text, volume_t text, weight_gram int,
  warehouse_id uuid,
  digital_file_type text, -- PDF / MP3 / ZIP dst, manual
  digital_link text, -- GDrive, JANGAN upload ke TroliOnline
  marketplace_links jsonb default '[]', -- [{name, url, active}]
  social_links jsonb default '[]', -- [{name, url, active}]
  pixel_fb text, pixel_tiktok text, pixel_google text,
  is_active boolean default true,
  created_at timestamptz default now()
);
alter table public.products enable row level security;
create policy "Seller A tidak bisa lihat produk Seller B" on public.products for all using (auth.uid() = owner_id);

-- 3. PRODUCT VARIANTS (per varian: stock, modal, supplier, margin)
create table if not exists public.product_variants (
  id uuid primary key default gen_random_uuid(),
  product_id uuid references public.products(id) on delete cascade not null,
  name text not null,
  price bigint default 0,
  modal_price bigint default 0,
  supplier_price bigint default 0,
  stock int default 0,
  created_at timestamptz default now()
);
alter table public.product_variants enable row level security;
create policy "Varian ikut owner produk" on public.product_variants for all using (
  exists (select 1 from public.products p where p.id = product_id and p.owner_id = auth.uid())
);

-- 4. WAREHOUSES / SUPPLIERS (gabung, diatur Admin + Seller)
create table if not exists public.warehouses (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid references public.profiles(id),
  name text not null,
  code text, -- MKS / JKT / SBY
  color_dot text default '#3B82F6',
  address text, province text, city text, district text, village text, postal_code text,
  phone text, pic_name text,
  kind text default 'gudang', -- gudang / supplier
  is_active boolean default true,
  created_at timestamptz default now()
);
alter table public.warehouses enable row level security;
create policy "Gudang milik seller" on public.warehouses for all using (auth.uid() = owner_id);

-- 5. DROPSHIP PRODUCTS (diisi Admin, diambil Seller)
create table if not exists public.dropship_products (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  description text,
  supplier_price bigint default 0,
  recommended_price bigint default 0,
  stock int default 0,
  warehouse_id uuid references public.warehouses(id),
  marketing_kit_url text, -- GDrive, diisi Admin per produk
  landing_design_url text, -- diisi Admin per produk
  is_active boolean default true,
  created_at timestamptz default now()
);
alter table public.dropship_products enable row level security;
create policy "Dropship bisa dibaca seller login" on public.dropship_products for select using (auth.role() = 'authenticated');

-- 6. ORDERS TOKO ONLINE (pakai pengiriman)
create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  store_id uuid references public.profiles(id) not null,
  code text unique not null, -- TRL-NAMATOKO-2026-0001
  buyer_name text, buyer_phone text, buyer_address text,
  items jsonb not null default '[]',
  subtotal bigint default 0,
  shipping_cost bigint default 0,
  discount bigint default 0,
  total bigint default 0, -- DIHITUNG ULANG DI SERVER, bukan dari frontend
  courier text, service text, resi text,
  status text default 'pending', -- pending / paid / shipped / done / cancelled
  note text,
  created_at timestamptz default now()
);
alter table public.orders enable row level security;
create policy "Order hanya milik toko" on public.orders for all using (auth.uid() = store_id);

-- 7. DROPSHIP ORDERS (di Seller, TANPA pengiriman, cukup upload resi marketplace)
create table if not exists public.dropship_orders (
  id uuid primary key default gen_random_uuid(),
  seller_id uuid references public.profiles(id) not null,
  dropship_product_id uuid references public.dropship_products(id),
  qty int default 1,
  supplier_price bigint default 0,
  shipping_fee_3pct bigint default 0, -- 3% maks 4000, seller yang bayar
  total bigint default 0,
  marketplace_resi_url text, -- upload resi dari marketplace
  status text default 'waiting', -- waiting / paid / shipped / done, HANYA Admin yang ubah
  created_at timestamptz default now()
);
alter table public.dropship_orders enable row level security;
create policy "Dropship order milik seller" on public.dropship_orders for all using (auth.uid() = seller_id);

-- 8. PROMO / KUPON / FLASH SALE
create table if not exists public.promos (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid references public.profiles(id) not null,
  kind text default 'kupon', -- promo / kupon / flashsale
  name text not null,
  product_ids uuid[] default '{}',
  product_source text default 'toko', -- toko / dropship
  discount_type text default 'percent', -- percent / rupiah / fixed_price
  discount_value bigint default 0,
  flash_start timestamptz, flash_end timestamptz, flash_stock int,
  is_active boolean default true,
  created_at timestamptz default now()
);
alter table public.promos enable row level security;
create policy "Promo milik seller" on public.promos for all using (auth.uid() = owner_id);

-- 9. WALLET TRANSACTIONS (Tarik min 50rb, Tambah Saldo)
create table if not exists public.wallet_transactions (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid references public.profiles(id) not null,
  kind text not null, -- topup / withdraw / order_income / dropship_fee
  amount bigint not null,
  proof_url text,
  status text default 'pending',
  created_at timestamptz default now()
);
alter table public.wallet_transactions enable row level security;
create policy "Wallet milik seller" on public.wallet_transactions for all using (auth.uid() = owner_id);

-- 10. PLATFORM SETTINGS (hanya Admin, dibaca semua toko)
create table if not exists public.platform_settings (
  id int primary key default 1,
  mengantar_api_key_encrypted text, -- simpan terenkripsi, JANGAN di frontend
  mengantar_merchant_id text,
  mengantar_webhook_url text,
  couriers jsonb default '[]',
  admin_bank_accounts jsonb default '[]',
  admin_qris_url text,
  admin_wallets jsonb default '[]',
  min_withdraw bigint default 50000,
  updated_at timestamptz default now()
);
insert into public.platform_settings (id) values (1) on conflict (id) do nothing;
alter table public.platform_settings enable row level security;
create policy "Platform settings hanya dibaca seller login" on public.platform_settings for select using (auth.role() = 'authenticated');

-- STORAGE: buat bucket di Dashboard > Storage > New Bucket
-- products (public, foto produk), proofs (private, bukti transfer), qris (public)
