create table if not exists public.store_landing_page_events (
  id uuid primary key default gen_random_uuid(),
  page_id uuid not null references public.store_landing_pages(id) on delete cascade,
  owner_id uuid not null references public.profiles(id) on delete cascade,
  event_name text not null check (event_name in ('PageView','ViewContent','AddToCart','InitiateCheckout','Purchase')),
  event_id uuid not null,
  referrer text,
  utm_source text,
  utm_medium text,
  utm_campaign text,
  utm_content text,
  utm_term text,
  created_at timestamptz not null default now(),
  constraint store_landing_page_events_page_event_uidx unique(page_id,event_id)
);
create index if not exists store_landing_page_events_owner_page_created_idx
  on public.store_landing_page_events(owner_id,page_id,created_at desc);
create index if not exists store_landing_page_events_owner_event_created_idx
  on public.store_landing_page_events(owner_id,event_name,created_at desc);
alter table public.store_landing_page_events enable row level security;
revoke all on table public.store_landing_page_events from anon, authenticated;
grant all on table public.store_landing_page_events to service_role;
