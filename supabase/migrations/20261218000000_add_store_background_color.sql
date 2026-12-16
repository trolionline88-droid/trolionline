alter table public.profiles
  add column if not exists store_background_color text not null default '#C8E6C9';

alter table public.profiles
  alter column store_background_color set default '#C8E6C9';

alter table public.profiles
  drop constraint if exists profiles_store_background_color_check;

alter table public.profiles
  add constraint profiles_store_background_color_check
  check (store_background_color ~ '^#[0-9A-Fa-f]{6}$');

update public.profiles
set store_background_color = '#C8E6C9'
where store_background_color = '#F8FAF8';
