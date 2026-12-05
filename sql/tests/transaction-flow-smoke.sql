-- TROLIONLINE transactional smoke test.
-- Run only against a non-production test project with the SQL editor.
-- All fixtures are rolled back. No real transfer or file upload is performed.
begin;
do $test$
declare
 v_user uuid := gen_random_uuid();
 v_product uuid := gen_random_uuid();
 v_order uuid := gen_random_uuid();
 v_submission uuid := gen_random_uuid();
 v_cancel_order uuid := gen_random_uuid();
 v_token text := encode(gen_random_bytes(32),'base64');
 v_result jsonb;
 v_stock integer;
 v_sold integer;
 v_fee bigint;
 v_total bigint;
 v_due bigint;
begin
 insert into auth.users(id,aud,role,email,encrypted_password,email_confirmed_at,raw_app_meta_data,raw_user_meta_data,created_at,updated_at)
 values(v_user,'authenticated','authenticated','smoke-'||replace(v_user::text,'-','')||'@trolionline.invalid','',now(),
  '{"provider":"email","providers":["email"]}'::jsonb,
  '{"account_type":"seller","store_name":"SMOKE TEST ROLLBACK"}'::jsonb,now(),now());
 update public.profiles set seller_status='active',membership_status='active',
  membership_expires_at=now()+interval '30 days' where id=v_user;
 insert into public.products(id,owner_id,name,sku,price,stock,is_active)
 values(v_product,v_user,'Produk Smoke Test','SMOKE-'||left(replace(v_product::text,'-',''),12),100000,10,true);
 insert into public.orders(id,store_id,code,buyer_id,buyer_name,buyer_phone,buyer_address,items,subtotal,
  shipping_cost,discount,total,status,payment_status,insurance_fee,shipping_fee_platform,affiliate_total,
  seller_remittance_total,shipping_address)
 values(v_order,v_user,'SMOKE-'||left(replace(v_order::text,'-',''),12),null,'Pembeli Uji','080000000000',
  'Alamat uji rollback',
  jsonb_build_array(jsonb_build_object('product_id',v_product,'name','Produk Smoke Test','quantity',1,'unit_price',100000,'line_total',100000)),
  100000,0,0,100500,'awaiting_shipping_quote','awaiting_transfer',500,0,0,0,
  '{"recipient_name":"Pembeli Uji","recipient_phone":"080000000000","address":"Alamat uji rollback"}'::jsonb);
 insert into public.order_access_tokens(order_id,token_hash,expires_at)
 values(v_order,encode(digest(v_token,'sha256'),'hex'),now()+interval '30 days');
 if exists(select 1 from public.order_access_tokens where order_id=v_order and token_hash=v_token) then
  raise exception 'raw access token must never be stored';
 end if;
 perform set_config('request.jwt.claim.sub','',true);
 perform set_config('request.jwt.claims','{"role":"service_role"}',true);
 v_result:=public.reserve_order_stock(v_order);
 if coalesce((v_result->>'ok')::boolean,false) is not true then raise exception 'reserve stock did not return ok'; end if;
 if (select count(*) from public.order_stock_reservations where order_id=v_order and released_at is null and consumed_at is null)<>1 then
  raise exception 'stock reservation missing';
 end if;
 perform set_config('request.jwt.claim.sub',v_user::text,true);
 perform set_config('request.jwt.claims',jsonb_build_object('sub',v_user,'role','authenticated')::text,true);
 v_result:=public.seller_confirm_order_shipping(v_order,20000);
 select shipping_fee_platform,total into v_fee,v_total from public.orders where id=v_order;
 if v_fee<>800 or v_total<>121300 then raise exception 'shipping calculation mismatch: fee %, total %',v_fee,v_total; end if;
 insert into public.order_payment_submissions(id,order_id,buyer_id,proof_url,status)
 values(v_submission,v_order,null,'smoke-test-rollback/proof.pdf','pending');
 v_result:=public.seller_review_order_payment(v_submission,true,'smoke test');
 select stock,sold_count into v_stock,v_sold from public.products where id=v_product;
 if v_stock<>9 or v_sold<>1 then raise exception 'stock was not consumed exactly once: stock %, sold %',v_stock,v_sold; end if;
 if not exists(select 1 from public.order_stock_reservations where order_id=v_order and consumed_at is not null) then
  raise exception 'reservation not consumed';
 end if;
 select coalesce(sum(amount),0) into v_due from public.platform_ledger
  where order_id=v_order and direction='debit' and reference_type='order_remittance';
 if v_due<>21300 then raise exception 'seller remittance ledger mismatch: %',v_due; end if;
 if not exists(select 1 from public.admin_finance_seller_reconciliation where seller_id=v_user and kind='shipping_deposit' and outstanding_amount=20000) then
  raise exception 'seller finance reconciliation did not report shipping deposit receivable';
 end if;
 insert into public.platform_ledger(seller_id,kind,amount,direction,reference_type,reference_id,note)
 values(v_user,'shipping_deposit',20000,'credit','seller_deposit',gen_random_uuid(),'smoke test deposit');
 if not exists(select 1 from public.admin_finance_seller_reconciliation where seller_id=v_user and kind='shipping_deposit' and outstanding_amount=0 and amount_received=20000) then
  raise exception 'seller deposit credit did not reconcile against receivable';
 end if;
 if not exists(select 1 from public.admin_finance_kind_summary where kind='shipping_fee' and total_due=800) then
  raise exception 'finance kind summary did not include shipping fee';
 end if;
 begin
  perform public.seller_review_order_payment(v_submission,true,'duplicate');
  raise exception 'duplicate payment verification unexpectedly succeeded';
 exception when others then
  if sqlerrm='duplicate payment verification unexpectedly succeeded' then raise; end if;
 end;
 insert into public.orders(id,store_id,code,buyer_id,items,subtotal,shipping_cost,discount,total,status,payment_status,shipping_address)
 values(v_cancel_order,v_user,'SMOKEC-'||left(replace(v_cancel_order::text,'-',''),12),null,
  jsonb_build_array(jsonb_build_object('product_id',v_product,'name','Produk Smoke Test','quantity',1,'unit_price',100000,'line_total',100000)),
  100000,0,0,100000,'awaiting_shipping_quote','awaiting_transfer','{}'::jsonb);
 perform set_config('request.jwt.claim.sub','',true);
 perform set_config('request.jwt.claims','{"role":"service_role"}',true);
 perform public.reserve_order_stock(v_cancel_order);
 update public.orders set status='cancelled' where id=v_cancel_order;
 if not exists(select 1 from public.order_stock_reservations where order_id=v_cancel_order and released_at is not null) then
  raise exception 'cancelled order did not release reservation';
 end if;
end
$test$;
rollback;
