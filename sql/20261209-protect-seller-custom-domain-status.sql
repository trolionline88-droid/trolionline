create or replace function private.protect_seller_custom_domain_status()
returns trigger
language plpgsql
security definer
set search_path = public, private, pg_temp
as $$
begin
  if auth.uid() = old.id and not private.is_platform_admin() then
    if new.domain_type is distinct from 'custom' then
      new.domain_status := 'active';
    elsif new.domain_type is distinct from old.domain_type
       or new.custom_domain is distinct from old.custom_domain then
      new.domain_status := 'pending_dns';
    else
      new.domain_status := old.domain_status;
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists profiles_protect_custom_domain_status on public.profiles;
create trigger profiles_protect_custom_domain_status
before update of domain_type, custom_domain, domain_status
on public.profiles
for each row
execute function private.protect_seller_custom_domain_status();