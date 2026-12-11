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
