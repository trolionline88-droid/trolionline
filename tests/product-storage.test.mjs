import test from 'node:test';
import assert from 'node:assert/strict';
import { getOwnedProductStoragePath } from '../lib/storefront/product-storage.ts';

const owner = '123e4567-e89b-12d3-a456-426614174000';
const object = '123e4567-e89b-12d3-a456-426614174001-foto-produk.webp';
const url = (path) => 'https://project.supabase.co/storage/v1/object/public/products/' + path;

test('extracts a direct product image owned by the seller', () => {
  assert.equal(getOwnedProductStoragePath(url(owner + '/' + object), owner), owner + '/' + object);
});

test('rejects external, foreign, nested, malformed and traversal paths', () => {
  for (const value of [
    'https://example.com/image.webp',
    url('other/' + object),
    url(owner + '/banners/' + object),
    url(owner + '/nested/' + object),
    url(owner + '/not-a-uuid-image.webp'),
    url(owner + '/123e4567-e89b-12d3-a456-426614174001-%2e%2e%2Fsecret.webp'),
    'not a url',
  ]) assert.equal(getOwnedProductStoragePath(value, owner), null, value);
});

test('rejects a valid object belonging to a different owner', () => {
  assert.equal(getOwnedProductStoragePath(url(owner + '/' + object), 'another-owner'), null);
});
