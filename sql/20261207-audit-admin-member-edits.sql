begin;
create or replace function private.audit_admin_member_profile_update()
returns trigger language plpgsql security definer set search_path=''
as $$
declare v_changes jsonb:='{}'::jsonb;
begin
 if auth.uid() is null or not private.is_platform_admin() then return new; end if;
 if old.store_name is distinct from new.store_name then v_changes:=v_changes||jsonb_build_object('store_name',jsonb_build_object('from',old.store_name,'to',new.store_name)); end if;
 if old.phone is distinct from new.phone then v_changes:=v_changes||jsonb_build_object('phone_changed',true); end if;
 if old.seller_status is distinct from new.seller_status then v_changes:=v_changes||jsonb_build_object('seller_status',jsonb_build_object('from',old.seller_status,'to',new.seller_status)); end if;
 if old.membership_status is distinct from new.membership_status then v_changes:=v_changes||jsonb_build_object('membership_status',jsonb_build_object('from',old.membership_status,'to',new.membership_status)); end if;
 if old.membership_expires_at is distinct from new.membership_expires_at then v_changes:=v_changes||jsonb_build_object('membership_expiry_changed',true); end if;
 if v_changes<>'{}'::jsonb then
  insert into public.audit_logs(actor_id,action,entity_type,entity_id,details)
  values(auth.uid(),'admin_member_profile_updated','member',new.id::text,v_changes);
 end if;
 return new;
end;
$$;
revoke all on function private.audit_admin_member_profile_update() from public,anon,authenticated;
drop trigger if exists audit_admin_member_profile_update_trigger on public.profiles;
create trigger audit_admin_member_profile_update_trigger after update on public.profiles
for each row execute function private.audit_admin_member_profile_update();
commit;