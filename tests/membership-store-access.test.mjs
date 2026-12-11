import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = (path) => readFileSync(new URL('../' + path, import.meta.url), 'utf8');
const publicStoreRoutes = [
  'app/toko/[slug]/page.tsx',
  'app/toko/[slug]/produk/[id]/page.tsx',
  'app/toko/[slug]/promo/page.tsx',
  'app/toko/[slug]/flash-sale/page.tsx',
  'app/toko/[slug]/checkout/page.tsx',
];

test('expired or inactive memberships cannot access any public storefront entry point', () => {
  for (const path of publicStoreRoutes) {
    const source = read(path);
    assert.match(source, /membership_status/ , path + ' checks membership status');
    assert.match(source, /membership_expires_at/ , path + ' checks expiry');
    assert.match(source, /seller_status/ , path + ' checks seller activation');
    assert.match(source, /new Date\([^)]*membership_expires_at\)[\s\S]*notFound\(\)/, path + ' hides expired stores');
  }
});

test('checkout API independently rejects inactive and expired stores even if called directly', () => {
  const route = read('app/api/checkout/route.ts');
  assert.match(route, /store\.seller_status!=='active'/);
  assert.match(route, /store\.membership_status!=='active'/);
  assert.match(route, /new Date\(store\.membership_expires_at\)<=new Date\(\)/);
  assert.match(route, /status:404/);
});
