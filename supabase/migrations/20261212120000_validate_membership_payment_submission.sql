create or replace function private.validate_membership_payment_submission()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_expected_amount bigint;
  v_is_admin boolean := coalesce(private.is_platform_admin(), false);
begin
  if not v_is_admin then
    if auth.uid() is null or new.seller_id is distinct from auth.uid() then
      raise exception 'not authorized to submit membership payment for this seller'
        using errcode = '42501';
    end if;

    if new.status is distinct from 'pending' then
      raise exception 'membership payment must start as pending'
        using errcode = '22023';
    end if;

    if new.period_days is distinct from 30 then
      raise exception 'membership renewal period must be 30 days'
        using errcode = '22023';
    end if;

    if new.proof_url is null
       or length(new.proof_url) > 512
       or new.proof_url not like new.seller_id::text || '/%'
       or new.proof_url like '%..%'
       or new.proof_url like '%\\%' then
      raise exception 'invalid membership payment proof path'
        using errcode = '22023';
    end if;

    select case
      when membership_promo_enabled then membership_price_promo
      else membership_price_regular
    end
    into v_expected_amount
    from public.platform_settings
    where id = 1;

    if v_expected_amount is null or v_expected_amount <= 0
       or new.amount is distinct from v_expected_amount then
      raise exception 'membership payment amount does not match current platform price'
        using errcode = '22023';
    end if;
  end if;

  return new;
end;
$function$;

revoke all on function private.validate_membership_payment_submission() from public, anon, authenticated;
drop trigger if exists validate_membership_payment_submission on public.membership_payments;
create trigger validate_membership_payment_submission
before insert on public.membership_payments
for each row execute function private.validate_membership_payment_submission();
