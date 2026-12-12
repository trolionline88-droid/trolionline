import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeCartLines, parseCart } from '../lib/storefront/cart.ts';

const valid = {
  productId: 'p-1', variantId: 'v-1', variantName: 'Merah', name: 'Kaos',
  price: 25000, image: 'https://cdn.example.com/a.jpg', storeSlug: 'toko-a',
  storeName: 'Toko A', quantity: 2,
};

test('keeps valid cart lines and clamps quantities', () => {
  assert.equal(normalizeCartLines([{ ...valid, quantity: 500 }])[0].quantity, 100);
});

test('drops malformed, unsafe, and incomplete cart records', () => {
  const rows = normalizeCartLines([
    valid,
    { ...valid, price: -1 },
    { ...valid, quantity: 0 },
    { ...valid, storeSlug: '' },
    { ...valid, image: 'javascript:alert(1)' },
  ]);
  assert.equal(rows.length, 1);
  assert.equal(rows[0].image, valid.image);
  assert.equal(normalizeCartLines([{ ...valid, image: 'javascript:alert(1)' }])[0].image, null);
});

test('merges duplicate product variants in the same store but keeps other stores separate', () => {
  const rows = normalizeCartLines([
    valid, { ...valid, quantity: 3 }, { ...valid, storeSlug: 'toko-b' },
  ]);
  assert.equal(rows.length, 2);
  assert.equal(rows[0].quantity, 5);
});

test('returns an empty cart for invalid JSON or non-array data', () => {
  assert.deepEqual(parseCart('{broken'), []);
  assert.deepEqual(parseCart(JSON.stringify({ productId: 'p-1' })), []);
});
