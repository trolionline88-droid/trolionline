-- Keep attribution for orders that were created while a landing page was published,
-- even if the seller unpublishes the page before the buyer's payment is verified.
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
      page_id, owner_id, event_name, event_id, variant_key,
      utm_source, utm_medium, utm_campaign, utm_content, utm_term
    )
    select
      lp.id, lp.owner_id, 'Purchase', new.id, new.landing_page_variant,
      new.utm_source, new.utm_medium, new.utm_campaign, new.utm_content, new.utm_term
    from public.store_landing_pages lp
    where lp.id = new.landing_page_id
      and lp.owner_id = new.store_id
    on conflict (page_id, event_id) do nothing;
  end if;
  return new;
end;
$$;
revoke all on function private.record_landing_page_purchase_event() from public, anon, authenticated;
