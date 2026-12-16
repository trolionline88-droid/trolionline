import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const sql=readFileSync(new URL('../sql/20261207-expand-admin-multidropship-catalog.sql',import.meta.url),'utf8');
test('catalog supports requested product attributes and safe category relation',()=>{for(const field of ['sku','category_id','modal_price','sold_count','weight_gram','dimension_length_cm','dimension_width_cm','dimension_height_cm','image_url','status'])assert.match(sql,new RegExp('add column if not exists '+field,'i'));assert.match(sql,/on delete set null/i);});
test('catalog categories are protected by admin-only RLS and retained via soft status',()=>{assert.match(sql,/enable row level security/i);assert.match(sql,/private\.is_platform_admin\(\)/i);assert.match(sql,/status in \('active','draft'\)/i);assert.doesNotMatch(sql,/drop table|truncate table|delete from public\.dropship_categories/i);});
test('supplier code and product SKU are generated automatically and audited',()=>{assert.match(sql,/new\.sku := 'MD-'/i);assert.match(sql,/new\.code := 'SUP-'/i);assert.match(sql,/audit_admin_catalog_change/i);});

test('admin catalog UI exposes category/status filters and net profit estimate',()=>{const ui=readFileSync(new URL('../components/admin-dropship-products.tsx',import.meta.url),'utf8');assert.match(ui,/Filter kategori/);assert.match(ui,/Filter status/);assert.match(ui,/estimatedNetProfit/);assert.match(ui,/Estimasi laba bersih/);assert.match(ui,/Semua kategori/);assert.match(ui,/Semua status/);});

test('admin catalog list shows operational summary and product category/supplier',()=>{const ui=readFileSync(new URL('../components/admin-dropship-products.tsx',import.meta.url),'utf8');for(const label of ['Total katalog','Produk aktif','Produk draf','Total stok tersedia','Kategori:','Supplier:'])assert.ok(ui.includes(label),label);assert.match(ui,/rows\.reduce\(\(total,p\)=>total\+Math\.max\(0,Number\(p\.stock\)\|\|0\),0\)/);});

test('admin category and supplier pages provide searchable status filters and accurate counts',()=>{const categories=readFileSync(new URL('../components/admin-dropship-categories.tsx',import.meta.url),'utf8');const suppliers=readFileSync(new URL('../components/admin-dropship-suppliers.tsx',import.meta.url),'utf8');for(const source of [categories,suppliers]){assert.match(source,/statusFilter/);assert.match(source,/filteredRows/);assert.match(source,/aria-label="Cari/);assert.match(source,/Aktif:/);assert.match(source,/Nonaktif:/);assert.match(source,/Tidak ada .* yang cocok/);}});

test('multidropship supplier warehouses have persistent catalog color choices',()=>{
 const migration=readFileSync(new URL('../supabase/migrations/20261217000000_add_warehouse_catalog_color.sql',import.meta.url),'utf8');
 const admin=readFileSync(new URL('../components/admin-dropship-suppliers.tsx',import.meta.url),'utf8');
 const workspace=readFileSync(new URL('../components/dropship-workspace.tsx',import.meta.url),'utf8');
 assert.match(migration,/add column if not exists catalog_color/i);
 assert.match(migration,/warehouses_catalog_color_check/i);
 assert.match(admin,/Warna gudang di katalog/);
 assert.match(admin,/catalog_color:catalogColor/);
 assert.match(workspace,/catalog_color:supplierColor/);
 assert.match(workspace,/warehouse:warehouses\(name,catalog_color/);
 assert.match(workspace,/backgroundColor:w\.catalog_color/);
});
