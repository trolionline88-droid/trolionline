begin;
revoke all privileges on table public.seller_categories,public.product_variants from anon,public;
revoke truncate,references,trigger on table public.seller_categories,public.product_variants from authenticated;
grant select,insert,update,delete on table public.seller_categories,public.product_variants to authenticated;
commit;