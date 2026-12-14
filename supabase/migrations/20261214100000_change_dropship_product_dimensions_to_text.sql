alter table public.dropship_products
  alter column volume type text
  using volume::text;

comment on column public.dropship_products.volume is
  'Dimensi produk dalam format teks bebas, contoh: 10 x 18 x 18 CM';