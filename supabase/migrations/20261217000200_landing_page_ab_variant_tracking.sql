alter table public.orders add column if not exists landing_page_variant text;
alter table public.store_landing_page_events add column if not exists variant_key text;
alter table public.orders drop constraint if exists orders_landing_page_variant_check;
alter table public.orders add constraint orders_landing_page_variant_check check (landing_page_variant is null or landing_page_variant in ('a','b'));
alter table public.store_landing_page_events drop constraint if exists store_landing_page_events_variant_key_check;
alter table public.store_landing_page_events add constraint store_landing_page_events_variant_key_check check (variant_key is null or variant_key in ('a','b'));
create index if not exists store_landing_page_events_variant_idx on public.store_landing_page_events(owner_id,page_id,variant_key,event_name,created_at desc);
create or replace function private.record_landing_page_purchase_event()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
 if new.payment_status='verified' and old.payment_status is distinct from new.payment_status and new.landing_page_id is not null then
  insert into public.store_landing_page_events(page_id,owner_id,event_name,event_id,variant_key,utm_source,utm_medium,utm_campaign,utm_content,utm_term)
  select lp.id,lp.owner_id,'Purchase',new.id,new.landing_page_variant,new.utm_source,new.utm_medium,new.utm_campaign,new.utm_content,new.utm_term
  from public.store_landing_pages lp where lp.id=new.landing_page_id and lp.owner_id=new.store_id and lp.status='published'
  on conflict(page_id,event_id) do nothing;
 end if;
 return new;
end;
$$;
revoke all on function private.record_landing_page_purchase_event() from public,anon,authenticated;
