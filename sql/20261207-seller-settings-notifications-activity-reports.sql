-- Seller store settings, admin activity, notifications indexes, and report support.
alter table public.profiles
  add column if not exists social_links jsonb not null default '[]'::jsonb,
  add column if not exists marketplace_links jsonb not null default '[]'::jsonb,
  add column if not exists pixel_fb text,
  add column if not exists pixel_tiktok text,
  add column if not exists pixel_google text;
do $$
begin
 if not exists(select 1 from pg_constraint where conrelid='public.profiles'::regclass and conname='profiles_social_links_array_check') then
  alter table public.profiles add constraint profiles_social_links_array_check check(jsonb_typeof(social_links)='array' and jsonb_array_length(social_links)<=10) not valid;
 end if;
 if not exists(select 1 from pg_constraint where conrelid='public.profiles'::regclass and conname='profiles_marketplace_links_array_check') then
  alter table public.profiles add constraint profiles_marketplace_links_array_check check(jsonb_typeof(marketplace_links)='array' and jsonb_array_length(marketplace_links)<=10) not valid;
 end if;
end $$;
create index if not exists audit_logs_created_at_desc_idx on public.audit_logs(created_at desc);
create index if not exists audit_logs_actor_created_at_desc_idx on public.audit_logs(actor_id,created_at desc);
