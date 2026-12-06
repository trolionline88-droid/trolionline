begin;
-- Affiliate data: participants read; only platform admins write.
drop policy if exists affiliate_commission_admin on public.affiliate_commissions;
drop policy if exists affiliate_commission_participant_read on public.affiliate_commissions;
create policy affiliate_commission_select on public.affiliate_commissions for select to authenticated
 using(private.is_platform_admin() or affiliate_id=(select auth.uid()) or seller_id=(select auth.uid()));
create policy affiliate_commission_admin_insert on public.affiliate_commissions for insert to authenticated with check(private.is_platform_admin());
create policy affiliate_commission_admin_update on public.affiliate_commissions for update to authenticated using(private.is_platform_admin()) with check(private.is_platform_admin());
create policy affiliate_commission_admin_delete on public.affiliate_commissions for delete to authenticated using(private.is_platform_admin());

drop policy if exists affiliate_link_admin on public.affiliate_links;
drop policy if exists affiliate_link_affiliate_create on public.affiliate_links;
drop policy if exists affiliate_link_participant_read on public.affiliate_links;
create policy affiliate_link_select on public.affiliate_links for select to authenticated
 using(private.is_platform_admin() or affiliate_id=(select auth.uid()) or seller_id=(select auth.uid()));
create policy affiliate_link_insert on public.affiliate_links for insert to authenticated with check(private.is_platform_admin() or (
 affiliate_id=(select auth.uid()) and exists(select 1 from public.products p where p.id=affiliate_links.product_id and p.owner_id=affiliate_links.seller_id and p.is_active)));
create policy affiliate_link_admin_update on public.affiliate_links for update to authenticated using(private.is_platform_admin()) with check(private.is_platform_admin());
create policy affiliate_link_admin_delete on public.affiliate_links for delete to authenticated using(private.is_platform_admin());

-- Retired dropship records remain stored and retain authenticated read/admin write semantics.
drop policy if exists dropship_orders_owner_read on public.dropship_orders;
drop policy if exists dropship_orders_platform_admin on public.dropship_orders;
create policy dropship_orders_select on public.dropship_orders for select to authenticated using(private.is_platform_admin() or seller_id=(select auth.uid()));
create policy dropship_orders_admin_insert on public.dropship_orders for insert to authenticated with check(private.is_platform_admin());
create policy dropship_orders_admin_update on public.dropship_orders for update to authenticated using(private.is_platform_admin()) with check(private.is_platform_admin());
create policy dropship_orders_admin_delete on public.dropship_orders for delete to authenticated using(private.is_platform_admin());

drop policy if exists dropship_products_authenticated_read on public.dropship_products;
drop policy if exists dropship_products_platform_admin on public.dropship_products;
create policy dropship_products_select on public.dropship_products for select to authenticated using(private.is_platform_admin() or (select auth.uid()) is not null);
create policy dropship_products_admin_insert on public.dropship_products for insert to authenticated with check(private.is_platform_admin());
create policy dropship_products_admin_update on public.dropship_products for update to authenticated using(private.is_platform_admin()) with check(private.is_platform_admin());
create policy dropship_products_admin_delete on public.dropship_products for delete to authenticated using(private.is_platform_admin());

-- Membership payments: seller reads/submits pending; admin manages all.
drop policy if exists membership_payment_admin on public.membership_payments;
drop policy if exists membership_payment_owner_read on public.membership_payments;
drop policy if exists membership_payment_owner_submit on public.membership_payments;
create policy membership_payment_select on public.membership_payments for select to authenticated using(private.is_platform_admin() or seller_id=(select auth.uid()));
create policy membership_payment_insert on public.membership_payments for insert to authenticated with check(private.is_platform_admin() or (seller_id=(select auth.uid()) and status='pending'));
create policy membership_payment_admin_update on public.membership_payments for update to authenticated using(private.is_platform_admin()) with check(private.is_platform_admin());
create policy membership_payment_admin_delete on public.membership_payments for delete to authenticated using(private.is_platform_admin());

-- Payment submissions: buyer/seller read; buyer may submit only for an eligible order; admin manages all.
drop policy if exists payment_submission_admin on public.order_payment_submissions;
drop policy if exists payment_submission_buyer_insert on public.order_payment_submissions;
drop policy if exists payment_submission_buyer_read on public.order_payment_submissions;
drop policy if exists payment_submission_seller_read on public.order_payment_submissions;
create policy payment_submission_select on public.order_payment_submissions for select to authenticated using(private.is_platform_admin()
 or buyer_id=(select auth.uid()) or exists(select 1 from public.orders o where o.id=order_payment_submissions.order_id and o.store_id=(select auth.uid())));
create policy payment_submission_insert on public.order_payment_submissions for insert to authenticated with check(private.is_platform_admin() or (
 buyer_id=(select auth.uid()) and status='pending' and proof_url like order_id::text||'/%'
 and exists(select 1 from public.orders o where o.id=order_payment_submissions.order_id and o.buyer_id=(select auth.uid())
 and ((o.status='awaiting_payment' and o.payment_status='awaiting_transfer') or (o.status='payment_rejected' and o.payment_status='rejected')))));
create policy payment_submission_admin_update on public.order_payment_submissions for update to authenticated using(private.is_platform_admin()) with check(private.is_platform_admin());
create policy payment_submission_admin_delete on public.order_payment_submissions for delete to authenticated using(private.is_platform_admin());

-- Orders: buyer and owning seller read; admin manages all.
drop policy if exists orders_buyer_read on public.orders;
drop policy if exists orders_owner_read on public.orders;
drop policy if exists orders_platform_admin on public.orders;
create policy orders_select on public.orders for select to authenticated using(private.is_platform_admin() or buyer_id=(select auth.uid()) or store_id=(select auth.uid()));
create policy orders_admin_insert on public.orders for insert to authenticated with check(private.is_platform_admin());
create policy orders_admin_update on public.orders for update to authenticated using(private.is_platform_admin()) with check(private.is_platform_admin());
create policy orders_admin_delete on public.orders for delete to authenticated using(private.is_platform_admin());

-- Ledger: seller reads own entries; admin manages all.
drop policy if exists ledger_admin_only on public.platform_ledger;
drop policy if exists ledger_seller_read_own on public.platform_ledger;
create policy ledger_select on public.platform_ledger for select to authenticated using(private.is_platform_admin() or seller_id=(select auth.uid()));
create policy ledger_admin_insert on public.platform_ledger for insert to authenticated with check(private.is_platform_admin());
create policy ledger_admin_update on public.platform_ledger for update to authenticated using(private.is_platform_admin()) with check(private.is_platform_admin());
create policy ledger_admin_delete on public.platform_ledger for delete to authenticated using(private.is_platform_admin());

-- Profiles: owner and admin access, admin-only delete.
drop policy if exists profiles_owner_insert on public.profiles;
drop policy if exists profiles_owner_select on public.profiles;
drop policy if exists profiles_owner_update on public.profiles;
drop policy if exists profiles_platform_admin on public.profiles;
create policy profiles_select on public.profiles for select to authenticated using(private.is_platform_admin() or id=(select auth.uid()));
create policy profiles_insert on public.profiles for insert to authenticated with check(private.is_platform_admin() or id=(select auth.uid()));
create policy profiles_update on public.profiles for update to authenticated using(private.is_platform_admin() or id=(select auth.uid())) with check(private.is_platform_admin() or id=(select auth.uid()));
create policy profiles_admin_delete on public.profiles for delete to authenticated using(private.is_platform_admin());

-- Seller deposits: owner read and permitted pending submit; admin manages all.
drop policy if exists seller_deposit_admin on public.seller_deposits;
drop policy if exists seller_deposit_owner_read on public.seller_deposits;
drop policy if exists seller_deposit_owner_submit on public.seller_deposits;
create policy seller_deposit_select on public.seller_deposits for select to authenticated using(private.is_platform_admin() or seller_id=(select auth.uid()));
create policy seller_deposit_insert on public.seller_deposits for insert to authenticated with check(private.is_platform_admin() or (seller_id=(select auth.uid()) and status='pending' and purpose<>'affiliate'));
create policy seller_deposit_admin_update on public.seller_deposits for update to authenticated using(private.is_platform_admin()) with check(private.is_platform_admin());
create policy seller_deposit_admin_delete on public.seller_deposits for delete to authenticated using(private.is_platform_admin());

-- Registration details: owner read, owner update only while revision is required; admin full access.
drop policy if exists seller_registration_admin_all on public.seller_registration_details;
drop policy if exists seller_registration_owner_read on public.seller_registration_details;
drop policy if exists seller_registration_owner_revision_update on public.seller_registration_details;
create policy seller_registration_select on public.seller_registration_details for select to authenticated using((select private.is_platform_admin()) or seller_id=(select auth.uid()));
create policy seller_registration_insert on public.seller_registration_details for insert to authenticated with check((select private.is_platform_admin()));
create policy seller_registration_update on public.seller_registration_details for update to authenticated
 using((select private.is_platform_admin()) or (seller_id=(select auth.uid()) and exists(select 1 from public.profiles p where p.id=(select auth.uid()) and p.seller_status='revision_required')))
 with check((select private.is_platform_admin()) or seller_id=(select auth.uid()));
create policy seller_registration_delete on public.seller_registration_details for delete to authenticated using((select private.is_platform_admin()));

-- Shipping records: owning seller read; admin manages all.
drop policy if exists shipping_admin on public.shipping_records;
drop policy if exists shipping_owner_read on public.shipping_records;
create policy shipping_select on public.shipping_records for select to authenticated using(private.is_platform_admin() or exists(select 1 from public.orders o where o.id=shipping_records.order_id and o.store_id=(select auth.uid())));
create policy shipping_admin_insert on public.shipping_records for insert to authenticated with check(private.is_platform_admin());
create policy shipping_admin_update on public.shipping_records for update to authenticated using(private.is_platform_admin()) with check(private.is_platform_admin());
create policy shipping_admin_delete on public.shipping_records for delete to authenticated using(private.is_platform_admin());

-- Wallet transactions: owner read; admin manages all.
drop policy if exists wallet_owner_read on public.wallet_transactions;
drop policy if exists wallet_platform_admin on public.wallet_transactions;
create policy wallet_select on public.wallet_transactions for select to authenticated using(private.is_platform_admin() or owner_id=(select auth.uid()));
create policy wallet_admin_insert on public.wallet_transactions for insert to authenticated with check(private.is_platform_admin());
create policy wallet_admin_update on public.wallet_transactions for update to authenticated using(private.is_platform_admin()) with check(private.is_platform_admin());
create policy wallet_admin_delete on public.wallet_transactions for delete to authenticated using(private.is_platform_admin());

-- Warehouse owner/admin access is one policy with identical OR semantics.
drop policy if exists warehouses_owner_all on public.warehouses;
drop policy if exists warehouses_platform_admin on public.warehouses;
create policy warehouses_owner_or_admin_all on public.warehouses for all to authenticated
 using(owner_id=(select auth.uid()) or private.is_platform_admin())
 with check(owner_id=(select auth.uid()) or private.is_platform_admin());
commit;