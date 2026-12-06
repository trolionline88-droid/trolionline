begin;
create or replace function public.admin_update_order_tracking(p_order_id uuid,p_courier text,p_service text,p_resi text)
returns jsonb language plpgsql security definer set search_path = ''
as $function$
declare v_order public.orders%rowtype; v_courier text:=nullif(trim(coalesce(p_courier,'')),''); v_service text:=nullif(trim(coalesce(p_service,'')),''); v_resi text:=upper(nullif(trim(coalesce(p_resi,'')),''));
begin
 if auth.uid() is null or not private.is_platform_admin() then raise exception 'not authorized' using errcode='42501'; end if;
 if v_courier is null or length(v_courier)>60 or v_service is null or length(v_service)>60 or v_resi is null or length(v_resi)<4 or length(v_resi)>80 or v_resi !~ '^[A-Z0-9-]+$' then raise exception 'invalid tracking details' using errcode='22023'; end if;
 select * into v_order from public.orders where id=p_order_id for update;
 if not found then raise exception 'order not found' using errcode='P0002'; end if;
 if v_order.status not in ('processing','shipped') then raise exception 'order is not ready for shipment' using errcode='55000'; end if;
 update public.orders set courier=v_courier,service=v_service,resi=v_resi,status='shipped' where id=p_order_id;
 insert into public.audit_logs(actor_id,action,entity_type,entity_id,details) values(auth.uid(),'admin_order_tracking_updated','order',p_order_id::text,jsonb_build_object('courier',v_courier,'service',v_service,'resi',v_resi,'status','shipped'));
 return jsonb_build_object('ok',true,'order_id',p_order_id,'status','shipped');
end;$function$;
revoke all on function public.admin_update_order_tracking(uuid,text,text,text) from public,anon;
grant execute on function public.admin_update_order_tracking(uuid,text,text,text) to authenticated;
commit;