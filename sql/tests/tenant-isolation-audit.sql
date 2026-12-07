-- Read-only tenant-isolation audit. Safe to run on production.
DO $audit$
DECLARE
  missing_rls text;
  missing_policy text;
  unsafe_views text;
BEGIN
  SELECT string_agg(t.table_name, ', ')
    INTO missing_rls
  FROM (VALUES
    ('profiles'),('products'),('warehouses'),('orders'),('order_shipments'),
    ('order_payment_submissions'),('membership_payments'),('seller_deposits'),
    ('withdrawal_requests'),('wallet_transactions'),('platform_ledger'),
    ('seller_registration_details'),('store_banners'),('affiliate_links'),
    ('affiliate_commissions')
  ) AS t(table_name)
  WHERE NOT EXISTS (
    SELECT 1 FROM pg_class c
    JOIN pg_namespace n ON n.oid=c.relnamespace
    WHERE n.nspname='public' AND c.relname=t.table_name
      AND c.relkind='r' AND c.relrowsecurity
  );
  IF missing_rls IS NOT NULL THEN
    RAISE EXCEPTION 'RLS is missing on: %', missing_rls;
  END IF;

  SELECT string_agg(t.table_name, ', ')
    INTO missing_policy
  FROM (VALUES
    ('profiles'),('products'),('warehouses'),('orders'),('order_shipments'),
    ('order_payment_submissions'),('membership_payments'),('seller_deposits'),
    ('withdrawal_requests'),('wallet_transactions'),('platform_ledger'),
    ('seller_registration_details'),('store_banners')
  ) AS t(table_name)
  WHERE NOT EXISTS (
    SELECT 1 FROM pg_policies p
    WHERE p.schemaname='public' AND p.tablename=t.table_name
  );
  IF missing_policy IS NOT NULL THEN
    RAISE EXCEPTION 'No RLS policy found for: %', missing_policy;
  END IF;

  SELECT string_agg(v.viewname, ', ')
    INTO unsafe_views
  FROM (VALUES ('storefronts'),('storefront_products'),('storefront_product_variants'),
               ('seller_finance_reconciliation')) AS v(viewname)
  WHERE NOT EXISTS (
    SELECT 1 FROM pg_class c
    JOIN pg_namespace n ON n.oid=c.relnamespace
    WHERE n.nspname='public' AND c.relname=v.viewname
      AND c.relkind='v' AND coalesce(c.reloptions,'{}') @> ARRAY['security_invoker=true']
  );
  IF unsafe_views IS NOT NULL THEN
    RAISE EXCEPTION 'Views must use security_invoker=true: %', unsafe_views;
  END IF;
END
$audit$;
