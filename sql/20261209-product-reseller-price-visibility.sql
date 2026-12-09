alter table public.products
  add column if not exists show_reseller_price boolean not null default false;

create or replace view public.storefront_products as
 SELECT pr.id,
    pr.owner_id,
    pr.type,
    pr.name,
    pr.category,
    pr.description,
    pr.price,
    pr.stock,
    pr.sold_count,
    pr.rating,
    pr.volume_p,
    pr.volume_l,
    pr.volume_t,
    pr.weight_gram,
    pr.created_at,
    pr.image_urls,
    CASE WHEN pr.show_reseller_price THEN pr.reseller_price ELSE NULL::bigint END AS reseller_price,
    CASE WHEN pr.show_reseller_price THEN pr.reseller_min_qty ELSE NULL::integer END AS reseller_min_qty
   FROM products pr
     JOIN profiles p ON p.id = pr.owner_id
  WHERE pr.is_active AND p.seller_status = 'active'::text AND p.membership_status = 'active'::text AND (p.membership_expires_at IS NULL OR p.membership_expires_at > now());