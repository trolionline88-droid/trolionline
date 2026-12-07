-- Keep the callable PostgREST entry point invoker-only while isolating the
-- privileged stock/order operation in the non-exposed private schema.
CREATE OR REPLACE FUNCTION private.place_dropship_order(
  p_product_id uuid,
  p_quantity integer,
  p_seller_sale_price_per_unit bigint
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, private, pg_temp
AS $function$
DECLARE
  v_seller_id uuid := auth.uid();
  v_product public.dropship_products%ROWTYPE;
  v_supplier_total bigint;
  v_sale_total bigint;
  v_fee bigint;
  v_profit bigint;
  v_order_id uuid;
BEGIN
  IF v_seller_id IS NULL THEN RAISE EXCEPTION 'Silakan masuk terlebih dahulu.'; END IF;
  IF p_quantity IS NULL OR p_quantity < 1 OR p_quantity > 10000 THEN RAISE EXCEPTION 'Jumlah pesanan tidak valid.'; END IF;
  IF p_seller_sale_price_per_unit IS NULL OR p_seller_sale_price_per_unit < 0 THEN RAISE EXCEPTION 'Harga jual tidak valid.'; END IF;
  SELECT * INTO v_product FROM public.dropship_products WHERE id = p_product_id AND is_active = true FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Produk tidak tersedia atau sudah nonaktif.'; END IF;
  IF v_product.stock < p_quantity THEN RAISE EXCEPTION 'Stok produk tidak mencukupi.'; END IF;
  IF p_seller_sale_price_per_unit < COALESCE(v_product.supplier_price, 0) THEN RAISE EXCEPTION 'Harga jual tidak boleh lebih rendah dari harga supplier.'; END IF;
  v_supplier_total := COALESCE(v_product.supplier_price, 0)::bigint * p_quantity;
  v_sale_total := p_seller_sale_price_per_unit * p_quantity;
  v_fee := CEIL(v_supplier_total * 0.03)::bigint;
  v_profit := v_sale_total - v_supplier_total - v_fee;
  IF v_profit < 0 THEN RAISE EXCEPTION 'Harga jual belum menutup biaya layanan 3 persen.'; END IF;
  UPDATE public.dropship_products SET stock = stock - p_quantity WHERE id = p_product_id AND stock >= p_quantity;
  IF NOT FOUND THEN RAISE EXCEPTION 'Stok berubah. Silakan muat ulang katalog.'; END IF;
  INSERT INTO public.dropship_orders (seller_id,dropship_product_id,qty,supplier_price,seller_sale_price,estimated_profit,shipping_fee_3pct,total,status)
  VALUES (v_seller_id,p_product_id,p_quantity,v_supplier_total,v_sale_total,v_profit,v_fee,v_supplier_total+v_fee,'waiting')
  RETURNING id INTO v_order_id;
  RETURN v_order_id;
END;
$function$;

REVOKE ALL ON FUNCTION private.place_dropship_order(uuid, integer, bigint) FROM PUBLIC, anon;
GRANT USAGE ON SCHEMA private TO authenticated;
GRANT EXECUTE ON FUNCTION private.place_dropship_order(uuid, integer, bigint) TO authenticated;

CREATE OR REPLACE FUNCTION public.place_dropship_order(
  p_product_id uuid,
  p_quantity integer,
  p_seller_sale_price_per_unit bigint
)
RETURNS uuid
LANGUAGE sql
SECURITY INVOKER
SET search_path = public, private, pg_temp
AS $function$
  SELECT private.place_dropship_order(p_product_id, p_quantity, p_seller_sale_price_per_unit);
$function$;

REVOKE ALL ON FUNCTION public.place_dropship_order(uuid, integer, bigint) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.place_dropship_order(uuid, integer, bigint) TO authenticated;
