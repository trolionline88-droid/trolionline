-- Applied to the existing production Supabase project as migration:
-- enforce_membership_payment_terms
-- This file is a record of the migration. Do not replay blindly on other projects.

create or replace function private.enforce_membership_payment_terms()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_price bigint;
  v_seller_status text;
begin
  select case
    when coalesce(ps.membership_promo_enabled, false) then ps.membership_price_promo
    else ps.membership_price_regular
  end
  into v_price
  from public.platform_settings ps
  where ps.id = 1;

  if v_price is null or v_price <= 0 then
    raise exception 'membership price is not configured';
  end if;

  select p.seller_status
  into v_seller_status
  from public.profiles p
  where p.id = new.seller_id
  for update;

  if v_seller_status is null or v_seller_status not in ('approved', 'awaiting_payment', 'active') then
    raise exception 'seller is not eligible for membership payment';
  end if;

  new.amount := v_price;
  new.period_days := 30;
  new.status := 'pending';
  new.reviewed_at := null;
  new.reviewed_by := null;
  new.review_note := null;
  return new;
end;
$$;

revoke all on function private.enforce_membership_payment_terms() from public, anon, authenticated;

drop trigger if exists enforce_membership_payment_terms on public.membership_payments;
create trigger enforce_membership_payment_terms
before insert on public.membership_payments
for each row execute function private.enforce_membership_payment_terms();
