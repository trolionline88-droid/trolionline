-- Keep public published testimonials readable while limiting mutations to admins.
DROP POLICY IF EXISTS platform_testimonials_admin_all ON public.platform_testimonials;
DROP POLICY IF EXISTS platform_testimonials_public_read ON public.platform_testimonials;

CREATE POLICY platform_testimonials_anon_read
ON public.platform_testimonials
FOR SELECT TO anon
USING (is_published = true);

CREATE POLICY platform_testimonials_authenticated_read
ON public.platform_testimonials
FOR SELECT TO authenticated
USING (is_published = true OR (SELECT private.is_platform_admin()));

CREATE POLICY platform_testimonials_admin_insert
ON public.platform_testimonials
FOR INSERT TO authenticated
WITH CHECK ((SELECT private.is_platform_admin()));

CREATE POLICY platform_testimonials_admin_update
ON public.platform_testimonials
FOR UPDATE TO authenticated
USING ((SELECT private.is_platform_admin()))
WITH CHECK ((SELECT private.is_platform_admin()));

CREATE POLICY platform_testimonials_admin_delete
ON public.platform_testimonials
FOR DELETE TO authenticated
USING ((SELECT private.is_platform_admin()));
