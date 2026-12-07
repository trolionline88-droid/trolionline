-- Preserve Mengantar's origin code for pickup and supplier address records.
ALTER TABLE public.warehouses
  ADD COLUMN IF NOT EXISTS origin_code text;

COMMENT ON COLUMN public.warehouses.address_region_id IS 'Mengantar /address/search _id used as origin_id for shipping estimates.';
COMMENT ON COLUMN public.warehouses.destination_code IS 'Mengantar destination code for the selected warehouse region.';
COMMENT ON COLUMN public.warehouses.origin_code IS 'Mengantar origin code for the selected warehouse region.';
