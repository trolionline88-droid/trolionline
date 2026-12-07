-- Non-destructive performance indexes for existing foreign keys.
-- These statements only add indexes; they do not delete or rewrite application data.
CREATE INDEX IF NOT EXISTS products_source_dropship_product_fk_idx
  ON public.products (source_dropship_product_id);

CREATE INDEX IF NOT EXISTS products_warehouse_owner_fk_idx
  ON public.products (warehouse_id, owner_id);

CREATE INDEX IF NOT EXISTS store_banners_owner_fk_idx
  ON public.store_banners (owner_id);

CREATE INDEX IF NOT EXISTS withdrawal_requests_seller_fk_idx
  ON public.withdrawal_requests (seller_id);

CREATE INDEX IF NOT EXISTS withdrawal_requests_reviewer_fk_idx
  ON public.withdrawal_requests (reviewed_by);
