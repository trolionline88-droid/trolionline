begin;
create or replace function public.guest_submit_order_payment_proof(p_order_id uuid,p_proof_url text,p_note text default null)
returns jsonb language plpgsql security definer set search_path=''
as $function$
declare v_order public.orders%rowtype; v_submission_id uuid; v_note text:=nullif(trim(coalesce(p_note,'')),'');
begin
 if coalesce(auth.jwt()->>'role','')<>'service_role' then raise exception 'not authorized' using errcode='42501'; end if;
 if p_proof_url is null or length(p_proof_url)>255 or p_proof_url not like p_order_id::text||'/%' then raise exception 'invalid proof path' using errcode='22023'; end if;
 if v_note is not null and length(v_note)>500 then raise exception 'invalid note' using errcode='22023'; end if;
 select * into v_order from public.orders where id=p_order_id for update;
 if not found then raise exception 'order not found' using errcode='P0002'; end if;
 if not ((v_order.status='awaiting_payment' and v_order.payment_status='awaiting_transfer') or (v_order.status='payment_rejected' and v_order.payment_status='rejected')) then
  raise exception 'order cannot accept payment proof' using errcode='55000';
 end if;
 if exists(select 1 from public.order_payment_submissions where order_id=p_order_id and status='pending') then raise exception 'payment proof is already under review' using errcode='23505'; end if;
 insert into public.order_payment_submissions(order_id,buyer_id,proof_url,note,status)
 values(p_order_id,v_order.buyer_id,p_proof_url,v_note,'pending') returning id into v_submission_id;
 update public.orders set status='awaiting_payment',payment_status='proof_submitted' where id=p_order_id;
 insert into public.audit_logs(actor_id,action,entity_type,entity_id,details)
 values(null,'guest_order_payment_proof_submitted','order',p_order_id::text,jsonb_build_object('submission_id',v_submission_id,'submission_status','pending'));
 return jsonb_build_object('ok',true,'submission_id',v_submission_id);
end;$function$;
revoke all on function public.guest_submit_order_payment_proof(uuid,text,text) from public,anon,authenticated;
grant execute on function public.guest_submit_order_payment_proof(uuid,text,text) to service_role;
commit;