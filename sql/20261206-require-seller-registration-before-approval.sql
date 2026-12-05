create or replace function public.admin_review_seller(p_seller_id uuid, p_action text, p_note text default null)
returns jsonb
language plpgsql
security definer
set search_path to ''
as $function$
declare v_profile public.profiles%rowtype;
begin
 if auth.uid() is null or not private.is_platform_admin() then
  raise exception 'not authorized' using errcode='42501';
 end if;
 if p_action not in ('approve','revision','reject','suspend','reactivate') then
  raise exception 'invalid action';
 end if;
 select * into v_profile from public.profiles where id=p_seller_id for update;
 if not found then raise exception 'seller not found'; end if;
 if p_action='approve' and not exists(
  select 1 from public.seller_registration_details where seller_id=p_seller_id
 ) then
  raise exception 'seller registration details incomplete';
 end if;
 update public.profiles set
  seller_status=case
   when p_action='approve' then case when membership_status='active' and membership_expires_at>now() then 'active' else 'approved' end
   when p_action='revision' then 'revision_required'
   when p_action='reject' then 'rejected'
   when p_action='suspend' then 'suspended'
   when p_action='reactivate' then case when membership_status='active' and membership_expires_at>now() then 'active' else 'approved' end
  end,
  seller_review_note=nullif(trim(coalesce(p_note,'')),''),
  seller_approved_at=case when p_action in ('approve','reactivate') then now() else seller_approved_at end
 where id=p_seller_id;
 insert into public.audit_logs(actor_id,action,entity_type,entity_id,details)
 values(auth.uid(),'seller_'||p_action,'seller',p_seller_id::text,jsonb_build_object('note',p_note));
 return jsonb_build_object('ok',true,'seller_id',p_seller_id,'action',p_action);
end;
$function$;
