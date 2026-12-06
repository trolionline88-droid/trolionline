begin;
grant select,insert,update,delete on table public.seller_categories to authenticated;
grant select,insert,update,delete on table public.product_variants to authenticated;
commit;
