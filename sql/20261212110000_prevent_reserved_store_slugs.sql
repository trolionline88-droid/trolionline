create or replace function private.prevent_reserved_store_slug()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_slug text := lower(btrim(coalesce(new.store_slug, '')));
begin
  if v_slug = any(array[
    'www','mail','ftp','ns1','ns2','ns3','ns4','api','admin','app',
    'seller','dashboard','login','signup','checkout','cart','pesanan',
    'keranjang','auth','support','help','static','assets','status',
    'webmail','smtp','imap','pop','cpanel','webdisk','autoconfig',
    'autodiscover','blog','docs','cdn'
  ]::text[]) then
    raise exception 'store slug is reserved' using errcode = '23514';
  end if;
  return new;
end;
$$;

revoke all on function private.prevent_reserved_store_slug() from public, anon, authenticated;

drop trigger if exists profiles_prevent_reserved_store_slug on public.profiles;
create trigger profiles_prevent_reserved_store_slug
before insert or update of store_slug on public.profiles
for each row
execute function private.prevent_reserved_store_slug();
