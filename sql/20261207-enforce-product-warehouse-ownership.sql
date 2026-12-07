-- A seller may only assign products to a warehouse owned by that same seller.
-- Imported dropship products keep warehouse_id NULL until their own fulfillment flow is configured.
ALTER TABLE public.warehouses
  ADD CONSTRAINT warehouses_id_owner_id_unique UNIQUE (id, owner_id);

ALTER TABLE public.products
  ADD CONSTRAINT products_warehouse_owner_fkey
  FOREIGN KEY (warehouse_id, owner_id)
  REFERENCES public.warehouses (id, owner_id)
  ON UPDATE RESTRICT
  ON DELETE RESTRICT;
