-- Supplemental schema changes applied to Supabase project pyiivpyytsdcmsuzmdvb on 2026-12-06.
create table if not exists public.store_banners(id uuid primary key default gen_random_uuid(),owner_id uuid not null references public.profiles(id) on delete cascade,title text not null check(char_length(btrim(title)) between 2 and 120),description text,image_url text not null,target_url text,is_published boolean not null default false,display_order integer not null default 0,starts_at timestamptz,ends_at timestamptz,created_at timestamptz not null default now(),updated_at timestamptz not null default now());
alter table public.store_banners enable row level security;
create policy store_banners_owner_select on public.store_banners for select to authenticated using(owner_id=(select auth.uid()) or private.is_platform_admin());
create policy store_banners_owner_insert on public.store_banners for insert to authenticated with check(owner_id=(select auth.uid()));
create policy store_banners_owner_update on public.store_banners for update to authenticated using(owner_id=(select auth.uid()) or private.is_platform_admin()) with check(owner_id=(select auth.uid()) or private.is_platform_admin());
create policy store_banners_owner_delete on public.store_banners for delete to authenticated using(owner_id=(select auth.uid()) or private.is_platform_admin());
create policy store_banners_public_read on public.store_banners for select to anon,authenticated using(is_published and (starts_at is null or starts_at<=now()) and (ends_at is null or ends_at>now()));
create table if not exists public.withdrawal_requests(id uuid primary key default gen_random_uuid(),seller_id uuid not null references public.profiles(id) on delete cascade,amount bigint not null check(amount>0),bank_name text not null,bank_account_number text not null,bank_account_name text not null,status text not null default 'pending' check(status in('pending','approved','rejected','paid')),admin_note text,requested_at timestamptz not null default now(),reviewed_at timestamptz,reviewed_by uuid references auth.users(id));
alter table public.withdrawal_requests enable row level security;
create policy withdrawal_requests_seller_select on public.withdrawal_requests for select to authenticated using(seller_id=(select auth.uid()) or private.is_platform_admin());
create policy withdrawal_requests_admin_update on public.withdrawal_requests for update to authenticated using(private.is_platform_admin()) with check(private.is_platform_admin());
create policy withdrawal_requests_admin_delete on public.withdrawal_requests for delete to authenticated using(private.is_platform_admin());
create policy warehouses_supplier_public_to_seller on public.warehouses for select to authenticated using(kind='supplier' and is_active=true);
create policy dropship_orders_seller_insert on public.dropship_orders for insert to authenticated with check(seller_id=(select auth.uid()) and status='waiting');
drop policy if exists withdrawal_requests_seller_insert on public.withdrawal_requests;
revoke insert on public.withdrawal_requests from authenticated;
create or replace function public.request_withdrawal(p_amount bigint) returns uuid language plpgsql security definer set search_path='' as $$
declare v_uid uuid:=auth.uid();v_balance bigint;v_min bigint;v_pending bigint;v_id uuid;v_bank text;v_account text;v_holder text;
begin
 if v_uid is null then raise exception 'Silakan masuk kembali.';end if;
 if p_amount is null or p_amount<=0 then raise exception 'Nominal penarikan tidak valid.';end if;
 select balance,bank_name,bank_account_number,bank_account_name into v_balance,v_bank,v_account,v_holder from public.profiles where id=v_uid for update;
 if not found then raise exception 'Akun tidak ditemukan.';end if;
 select coalesce(min_withdraw,50000) into v_min from public.public_platform_settings where id=1;
 select coalesce(sum(amount),0) into v_pending from public.withdrawal_requests where seller_id=v_uid and status in('pending','approved');
 if p_amount<v_min then raise exception 'Minimum penarikan adalah Rp %.',v_min;end if;
 if coalesce(v_bank,'')='' or coalesce(v_account,'')='' or coalesce(v_holder,'')='' then raise exception 'Lengkapi rekening pencairan pada data pendaftaran toko.';end if;
 if p_amount>greatest(coalesce(v_balance,0)-v_pending,0) then raise exception 'Saldo tersedia tidak mencukupi setelah memperhitungkan permintaan yang masih diproses.';end if;
 insert into public.withdrawal_requests(seller_id,amount,bank_name,bank_account_number,bank_account_name) values(v_uid,p_amount,v_bank,v_account,v_holder) returning id into v_id;return v_id;
end;$$;
revoke all on function public.request_withdrawal(bigint) from public,anon;grant execute on function public.request_withdrawal(bigint) to authenticated;
create or replace function public.admin_review_withdrawal(p_request_id uuid,p_status text,p_note text default null) returns jsonb language plpgsql security definer set search_path='' as $$
declare v_request public.withdrawal_requests%rowtype;v_balance bigint;
begin
 if not private.is_platform_admin() then raise exception 'Akses Super Admin diperlukan.';end if;
 if p_status not in('approved','rejected','paid') then raise exception 'Status penarikan tidak valid.';end if;
 select * into v_request from public.withdrawal_requests where id=p_request_id for update;
 if not found then raise exception 'Permintaan penarikan tidak ditemukan.';end if;
 if v_request.status in('rejected','paid') then raise exception 'Permintaan ini sudah selesai diproses.';end if;
 if p_status='paid' then
  if v_request.status not in('approved','pending') then raise exception 'Setujui permintaan sebelum menandai sudah dibayar.';end if;
  select balance into v_balance from public.profiles where id=v_request.seller_id for update;
  if coalesce(v_balance,0)<v_request.amount then raise exception 'Saldo akun tidak mencukupi untuk pencatatan pembayaran.';end if;
  update public.profiles set balance=coalesce(balance,0)-v_request.amount where id=v_request.seller_id;
  insert into public.wallet_transactions(owner_id,kind,amount,status) values(v_request.seller_id,'withdrawal',v_request.amount,'paid');
 end if;
 update public.withdrawal_requests set status=p_status,admin_note=nullif(btrim(p_note),''),reviewed_at=now(),reviewed_by=auth.uid() where id=p_request_id;
 insert into public.audit_logs(actor_id,action,entity_type,entity_id,details) values(auth.uid(),'withdrawal_'||p_status,'withdrawal_request',p_request_id::text,jsonb_build_object('amount',v_request.amount,'seller_id',v_request.seller_id));
 return jsonb_build_object('success',true,'status',p_status);
end;$$;
revoke all on function public.admin_review_withdrawal(uuid,text,text) from public,anon;grant execute on function public.admin_review_withdrawal(uuid,text,text) to authenticated;
