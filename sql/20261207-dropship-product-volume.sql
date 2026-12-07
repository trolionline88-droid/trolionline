alter table public.dropship_products add column if not exists volume numeric(12,2);
comment on column public.dropship_products.volume is 'Volume produk dalam cm3, diisi manual oleh Admin';
