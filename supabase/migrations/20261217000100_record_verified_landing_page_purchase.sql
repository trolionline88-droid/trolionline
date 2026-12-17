-- Record a landing-page Purchase only when the associated order transitions to verified.
-- The event is written by the database, not accepted from the public browser endpoint.
create or replace function private.record_landing_page_purchase_event()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.payment_status = 'verified'
     and old.payment_status is distinct from new.payment_status
     and new.landing_page_id is not null then
    insert into public.store_landing_page_events (
      page_id, owner_id, event_name, event_id,
      utm_source, utm_medium, utm_campaign, utm_content, utm_term
    )
    select
      lp.id, lp.owner_id, 'Purchase', new.id,
      new.utm_source, new.utm_medium, new.utm_campaign, new.utm_content, new.utm_term
    from public.store_landing_pages lp
    where lp.id = new.landing_page_id
      and lp.owner_id = new.store_id
      and lp.status = 'published'
    on conflict (page_id, event_id) do nothing;
  end if;
  return new;
end;
$$;

revoke all on function private.record_landing_page_purchase_event() from public, anon, authenticated;

drop trigger if exists orders_record_landing_page_purchase on public.orders;
create trigger orders_record_landing_page_purchase
after update of payment_status on public.orders
for each row
when (new.payment_status = 'verified' and old.payment_status is distinct from new.payment_status)
execute function private.record_landing_page_purchase_event();
