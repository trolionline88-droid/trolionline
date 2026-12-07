begin;
drop policy if exists dropship_categories_admin_select on public.dropship_categories;
drop policy if exists dropship_categories_seller_active_select on public.dropship_categories;
create policy dropship_categories_select on public.dropship_categories
for select to authenticated
using (is_active=true or (select private.is_platform_admin()));
commit;