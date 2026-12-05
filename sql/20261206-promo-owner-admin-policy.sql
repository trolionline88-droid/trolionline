drop policy if exists promos_owner_all on public.promos;
drop policy if exists promos_platform_admin on public.promos;
create policy promos_owner_or_platform_admin
on public.promos
for all
to authenticated
using (owner_id = (select auth.uid()) or private.is_platform_admin())
with check (owner_id = (select auth.uid()) or private.is_platform_admin());
