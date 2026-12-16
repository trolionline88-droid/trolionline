alter table public.store_landing_pages drop constraint if exists store_landing_pages_status_check;
alter table public.store_landing_pages add constraint store_landing_pages_status_check check (status in ('draft','published','archived'));
alter table public.store_landing_pages add column if not exists published_at timestamptz;
create or replace function public.set_store_landing_page_updated_at()
returns trigger language plpgsql set search_path = public as $$
begin
 new.updated_at=now();
 if new.status='published' and old.status is distinct from 'published' then new.published_at=now();
 elsif new.status<>'published' then new.published_at=null; end if;
 return new;
end; $$;
drop trigger if exists store_landing_pages_updated_at on public.store_landing_pages;
create trigger store_landing_pages_updated_at before update on public.store_landing_pages for each row execute function public.set_store_landing_page_updated_at();
\ncreate unique index if not exists store_landing_pages_slug_global_uidx on public.store_landing_pages(slug);\nalter table public.store_landing_pages add column if not exists seo_title text;\nalter table public.store_landing_pages add column if not exists seo_description text;\nalter table public.store_landing_pages add column if not exists og_image text;\nalter table public.store_landing_pages drop constraint if exists store_landing_pages_seo_title_length;\nalter table public.store_landing_pages add constraint store_landing_pages_seo_title_length check (seo_title is null or length(seo_title)<=140);\nalter table public.store_landing_pages drop constraint if exists store_landing_pages_seo_description_length;\nalter table public.store_landing_pages add constraint store_landing_pages_seo_description_length check (seo_description is null or length(seo_description)<=300);