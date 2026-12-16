create table if not exists public.store_landing_pages (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles(id) on delete cascade,
  product_id uuid not null references public.products(id) on delete cascade,
  slug text not null,
  title text not null,
  status text not null default 'draft' check (status in ('draft','published')),
  content jsonb not null default '{"version":1,"blocks":[]}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint store_landing_pages_slug_format check (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$' and length(slug) between 2 and 80),
  constraint store_landing_pages_title_length check (length(trim(title)) between 1 and 140),
  constraint store_landing_pages_content_object check (jsonb_typeof(content) = 'object'),
  constraint store_landing_pages_content_size check (octet_length(content::text) <= 200000)
);
create unique index if not exists store_landing_pages_owner_slug_uidx on public.store_landing_pages(owner_id, slug);
create index if not exists store_landing_pages_owner_product_idx on public.store_landing_pages(owner_id, product_id, created_at desc);
alter table public.store_landing_pages enable row level security;
revoke all on public.store_landing_pages from anon, authenticated;
grant select, insert, update, delete on public.store_landing_pages to authenticated;
drop policy if exists "seller manages own landing pages" on public.store_landing_pages;
create policy "seller manages own landing pages" on public.store_landing_pages for all to authenticated using ((select auth.uid()) = owner_id) with check ((select auth.uid()) = owner_id);
