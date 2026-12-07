import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const warehouse=readFileSync('app/seller/gudang/page.tsx','utf8');
const checkout=readFileSync('app/api/checkout/route.ts','utf8');

test('warehouse management never physically deletes warehouse records',()=>{
  assert.match(warehouse,/update\(\{is_active:next\}\)/);
  assert.match(warehouse,/Data gudang dan riwayat pengiriman tetap disimpan/);
  assert.doesNotMatch(warehouse,/\.from\('warehouses'\)\.delete\(/);
});
test('warehouse deactivation protects the last active warehouse and active products',()=>{
  assert.match(warehouse,/activeCount<=1/);
  assert.match(warehouse,/\.eq\('warehouse_id',id\)\.eq\('is_active',true\)/);
  assert.match(warehouse,/Pindahkan produk tersebut ke gudang lain/);
});
test('checkout rejects products assigned to inactive or foreign warehouses',()=>{
  assert.match(checkout,/\.from\('warehouses'\)\.select\('id,is_active'\)\.eq\('owner_id',store\.id\)/);
  assert.match(checkout,/activeWarehouseIds\.has\(p\.warehouse_id\)/);
  assert.match(checkout,/gudang yang belum aktif/);
});
