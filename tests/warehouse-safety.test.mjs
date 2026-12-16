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
test('checkout validates seller warehouses and maps dropship products only to their active admin supplier warehouse',()=>{
  const origins=readFileSync('lib/commerce/fulfillment-origin.ts','utf8');
  assert.match(checkout,/resolveFulfillmentOrigins\(admin,store\.id,products\|\|\[\]\)/);
  assert.match(origins,/from\('dropship_products'\)/);
  assert.match(origins,/warehouse\\?\\.owner_id\\s*===\\s*null\\s*&&\\s*warehouse\\?\\.kind\\s*===\\s*'supplier'/);
  assert.match(origins,/warehouse\\?\\.owner_id\\s*===\\s*storeId/);
  assert.match(origins,/!warehouse\.is_active/);
});
