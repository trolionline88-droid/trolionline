alter table public.orders
  add column if not exists landing_page_id uuid references public.store_landing_pages(id) on delete set null,
  add column if not exists utm_source text,
  add column if not exists utm_medium text,
  add column if not exists utm_campaign text,
  add column if not exists utm_content text,
  add column if not exists utm_term text;
create index if not exists orders_landing_page_created_idx
  on public.orders(landing_page_id,created_at desc)
  where landing_page_id is not null;
