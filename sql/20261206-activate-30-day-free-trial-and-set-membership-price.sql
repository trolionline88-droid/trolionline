-- Align the single membership price and activate a one-time 30-day trial after seller approval.
update public.platform_settings
set membership_price_regular = 49000,
    membership_price_promo = 49000,
    membership_promo_enabled = false,
    updated_at = now()
where id = 1;

create or replace function private.admin_review_seller(
  p_seller_id uuid,
  p_action text,
  p_note text default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_profile public.profiles%rowtype;
  v_start_trial boolean := false;
begin
  if auth.uid() is null or not private.is_platform_admin() then
    raise exception 'not authorized' using errcode = '42501';
  end if;

  if p_action not in ('approve','revision','reject','suspend','reactivate') then
    raise exception 'invalid action';
  end if;

  select * into v_profile
  from public.profiles
  where id = p_seller_id
  for update;

  if not found then
    raise exception 'seller not found';
  end if;

  if p_action = 'approve' and not exists (
    select 1 from public.seller_registration_details where seller_id = p_seller_id
  ) then
    raise exception 'seller registration details incomplete';
  end if;

  v_start_trial :=
    p_action = 'approve'
    and v_profile.seller_approved_at is null
    and v_profile.trial_ends_at is null
    and v_profile.membership_expires_at is null
    and v_profile.membership_status = 'awaiting_payment';

  update public.profiles
  set
    seller_status = case
      when p_action = 'approve' then
        case
          when v_start_trial then 'active'
          when membership_status = 'active' and membership_expires_at > now() then 'active'
          else 'approved'
        end
      when p_action = 'revision' then 'revision_required'
      when p_action = 'reject' then 'rejected'
      when p_action = 'suspend' then 'suspended'
      when p_action = 'reactivate' then
        case when membership_status = 'active' and membership_expires_at > now() then 'active' else 'approved' end
    end,
    membership_status = case when v_start_trial then 'active' else membership_status end,
    membership_expires_at = case when v_start_trial then now() + interval '30 days' else membership_expires_at end,
    trial_ends_at = case when v_start_trial then now() + interval '30 days' else trial_ends_at end,
    seller_review_note = nullif(trim(coalesce(p_note,'')), ''),
    seller_approved_at = case when p_action in ('approve','reactivate') then coalesce(seller_approved_at, now()) else seller_approved_at end
  where id = p_seller_id;

  insert into public.audit_logs(actor_id, action, entity_type, entity_id, details)
  values (
    auth.uid(),
    'seller_' || p_action,
    'seller',
    p_seller_id::text,
    jsonb_build_object('note', p_note, 'free_trial_started', v_start_trial, 'free_trial_days', case when v_start_trial then 30 else 0 end)
  );

  return jsonb_build_object(
    'ok', true,
    'seller_id', p_seller_id,
    'action', p_action,
    'free_trial_started', v_start_trial,
    'trial_days', case when v_start_trial then 30 else 0 end
  );
end;
$function$;
