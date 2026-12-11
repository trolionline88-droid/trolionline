create unique index if not exists profiles_store_slug_ci_unique_idx
on public.profiles (lower(store_slug))
where store_slug is not null;

create unique index if not exists profiles_custom_domain_unique_idx
on public.profiles (lower(custom_domain))
where domain_type = 'custom' and custom_domain is not null;
