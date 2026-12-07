-- Master administrative regions for Indonesia.
-- Source data imported from cahyadsn/wilayah db/wilayah.sql (MIT licensed),
-- based on Kepmendagri No. 300.2.2-2138 Tahun 2025. Kepmendagri 300.2.2-2430
-- Tahun 2025 amended island records; it did not change the region hierarchy.

create table if not exists public.indonesia_regions (
  code text primary key,
  name text not null,
  level smallint not null check (level between 1 and 4),
  parent_code text references public.indonesia_regions(code) on update cascade on delete restrict,
  region_type text not null check (region_type in ('provinsi','kabupaten','kota','kecamatan','kelurahan','desa')),
  source_version text not null default 'Kepmendagri 300.2.2-2138 Tahun 2025'
);
create index if not exists indonesia_regions_parent_level_idx on public.indonesia_regions(parent_code, level, name);
create index if not exists indonesia_regions_level_name_idx on public.indonesia_regions(level, lower(name));
alter table public.indonesia_regions enable row level security;
drop policy if exists "Public can read Indonesian administrative regions" on public.indonesia_regions;
create policy "Public can read Indonesian administrative regions" on public.indonesia_regions for select to anon, authenticated using (true);
grant select on public.indonesia_regions to anon, authenticated;
revoke insert, update, delete, truncate, references, trigger on public.indonesia_regions from anon, authenticated;
comment on table public.indonesia_regions is 'Master wilayah administratif Indonesia; hanya referensi publik, bukan ID tujuan kurir Mengantar.';
