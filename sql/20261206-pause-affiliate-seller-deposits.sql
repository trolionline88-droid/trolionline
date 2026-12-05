-- Stop new seller-side affiliate deposits while preserving historical rows.
drop policy if exists seller_deposit_owner_submit on public.seller_deposits;
create policy seller_deposit_owner_submit
on public.seller_deposits
for insert
to authenticated
with check (
  seller_id = (select auth.uid())
  and status = 'pending'
  and purpose <> 'affiliate'
);
