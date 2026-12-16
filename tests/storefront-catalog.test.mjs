import test from 'node:test';
import assert from 'node:assert/strict';
import { getCatalogCategories, matchesCatalogCategory } from '../lib/storefront/catalog.ts';

test('kategori katalog dirapikan, dihapus duplikat, dan diurutkan', () => {
  assert.deepEqual(getCatalogCategories([
    {category:' Pakaian '}, {category:'Makanan'}, {category:'Pakaian'}, {category:'  '}, {category:null}
  ]), ['Semua kategori','Makanan','Pakaian']);
});

test('filter kategori mencocokkan nilai yang memiliki spasi tidak sengaja', () => {
  assert.equal(matchesCatalogCategory(' Pakaian ', 'Pakaian'), true);
  assert.equal(matchesCatalogCategory(null, 'Pakaian'), false);
  assert.equal(matchesCatalogCategory('Makanan', 'Semua kategori'), true);
});

test('public storefront maps dropship supplier warehouse color to product cards', () => {
  const { readFileSync } = require('node:fs');
  const page = readFileSync('app/toko/[slug]/page.tsx', 'utf8');
  const catalog = readFileSync('components/storefront-catalog.tsx', 'utf8');
  assert.match(page,/source_dropship_product_id/);
  assert.match(page,/dropship_products/);
  assert.match(page,/catalog_color/);
  assert.match(catalog,/warehouseColor\?:string\|null/);
  assert.match(catalog,/p\.warehouseColor/);
});
