import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const source = readFileSync(new URL('../app/seller/notifikasi/page.tsx', import.meta.url), 'utf8');

test('seller low-stock notifications only query active physical products', () => {
  assert.match(source, /from\('products'\)\.select\('id,name,stock,is_active,type'\)/);
  assert.match(source, /\.eq\('type','fisik'\)\.eq\('is_active',true\)\.lte\('stock',5\)/);
  assert.match(source, /Stok produk menipis/);
});
