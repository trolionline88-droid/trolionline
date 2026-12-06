begin;
create or replace function public.seller_rename_category(p_category_id uuid,p_name text)
returns jsonb language plpgsql security invoker set search_path=''
as $function$
declare v_owner uuid:=auth.uid(); v_old_name text; v_new_name text:=nullif(trim(coalesce(p_name,'')),'');
begin
 if v_owner is null then raise exception 'not authorized' using errcode='42501'; end if;
 if v_new_name is null or length(v_new_name)<2 or length(v_new_name)>60 then raise exception 'invalid category name' using errcode='22023'; end if;
 select name into v_old_name from public.seller_categories where id=p_category_id and owner_id=v_owner for update;
 if not found then raise exception 'category not found' using errcode='P0002'; end if;
 update public.products set category=v_new_name where owner_id=v_owner and category=v_old_name;
 update public.seller_categories set name=v_new_name,updated_at=now() where id=p_category_id and owner_id=v_owner;
 return jsonb_build_object('ok',true,'category_id',p_category_id,'name',v_new_name);
end;$function$;
create or replace function public.seller_delete_category(p_category_id uuid)
returns jsonb language plpgsql security invoker set search_path=''
as $function$
declare v_owner uuid:=auth.uid(); v_name text;
begin
 if v_owner is null then raise exception 'not authorized' using errcode='42501'; end if;
 select name into v_name from public.seller_categories where id=p_category_id and owner_id=v_owner for update;
 if not found then raise exception 'category not found' using errcode='P0002'; end if;
 update public.products set category=null where owner_id=v_owner and category=v_name;
 delete from public.seller_categories where id=p_category_id and owner_id=v_owner;
 return jsonb_build_object('ok',true,'category_id',p_category_id);
end;$function$;
revoke all on function public.seller_rename_category(uuid,text) from public,anon;
revoke all on function public.seller_delete_category(uuid) from public,anon;
grant execute on function public.seller_rename_category(uuid,text) to authenticated;
grant execute on function public.seller_delete_category(uuid) to authenticated;
commit;