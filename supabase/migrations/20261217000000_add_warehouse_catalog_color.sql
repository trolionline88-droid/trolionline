alter table public.warehouses
  add column if not exists catalog_color text not null default '#2563eb';

with ranked as (
  select id,
         row_number() over (order by created_at asc, id asc) as rn
  from public.warehouses
  where kind = 'supplier' and owner_id is null
)
update public.warehouses w
set catalog_color = (array['#2563eb','#16a34a','#ea580c','#9333ea','#db2777'])[((ranked.rn - 1) % 5) + 1]
from ranked
where ranked.id = w.id;

alter table public.warehouses
  drop constraint if exists warehouses_catalog_color_check;
alter table public.warehouses
  add constraint warehouses_catalog_color_check
  check (catalog_color ~ '^#[0-9A-Fa-f]{6}$');
