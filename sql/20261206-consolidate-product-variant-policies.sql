begin;
drop policy if exists products_owner_all on public.products;
drop policy if exists products_platform_admin on public.products;
create policy products_owner_or_admin_all on public.products for all to authenticated
 using(owner_id=(select auth.uid()) or private.is_platform_admin())
 with check(owner_id=(select auth.uid()) or private.is_platform_admin());

drop policy if exists variants_owner_all on public.product_variants;
drop policy if exists variants_platform_admin on public.product_variants;
create policy variants_owner_or_admin_all on public.product_variants for all to authenticated
 using(exists(select 1 from public.products p where p.id=product_variants.product_id and p.owner_id=(select auth.uid())) or private.is_platform_admin())
 with check(exists(select 1 from public.products p where p.id=product_variants.product_id and p.owner_id=(select auth.uid())) or private.is_platform_admin());
commit;