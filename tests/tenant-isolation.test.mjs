import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const tracking=readFileSync('app/api/seller/mengantar/track/route.ts','utf8');
const checkout=readFileSync('app/api/checkout/route.ts','utf8');
const warehouse=readFileSync('app/seller/gudang/page.tsx','utf8');
const audit=readFileSync('sql/tests/tenant-isolation-audit.sql','utf8');

test('seller tracking endpoint scopes every order lookup to the signed-in seller',()=>{
  assert.match(tracking,/\.eq\('store_id',user\.id\)/);
  assert.match(tracking,/auth\.getUser\(\)/);
});
test('checkout scopes store products and promos while validating seller or mapped admin supplier origins',()=>{
  const origins=readFileSync('lib/commerce/fulfillment-origin.ts','utf8');
  assert.match(checkout,/\.from\('products'\)[\s\S]*?\.eq\('owner_id',store\.id\)/);
  assert.match(checkout,/resolveFulfillmentOrigins\(admin,store\.id,products\|\|\[\]\)/);
  assert.match(checkout,/\.from\('promos'\)[\s\S]*?\.eq\('owner_id',store\.id\)/);
  assert.match(origins,/warehouse\?\.owner_id\s*===\s*null\s*&&\s*warehouse\?\.kind\s*===\s*'supplier'/);
  assert.match(origins,/warehouse\?\.owner_id\s*===\s*storeId/);
  assert.match(origins,/!warehouse\.is_active/);
});
test('seller warehouse operations are owner-scoped',()=>{
  assert.match(warehouse,/\.from\('warehouses'\)[\s\S]*?\.eq\('owner_id',user\.id\)/);
  assert.match(warehouse,/\.eq\('id',id\)\.eq\('owner_id',userId\)/);
});
test('database audit enforces RLS and security-invoker views',()=>{
  assert.match(audit,/relrowsecurity/);
  assert.match(audit,/pg_policies/);
  assert.match(audit,/security_invoker=true/);
});
