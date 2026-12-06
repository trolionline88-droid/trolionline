create unique index if not exists membership_payments_one_pending_per_seller on public.membership_payments(seller_id) where status='pending';
