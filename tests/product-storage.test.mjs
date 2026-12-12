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

import { getProductPublishError } from '../lib/storefront/product-publishing.ts';

const physicalProduct = {
  type: 'fisik',
  name: 'Produk contoh',
  price: 15000,
  warehouse_id: 'warehouse-active',
  weight_gram: 250,
};

test('allows a physical product to be published only with an active warehouse and valid weight', () => {
  assert.equal(getProductPublishError(physicalProduct, ['warehouse-active']), null);
  assert.match(getProductPublishError({ ...physicalProduct, warehouse_id: null }, ['warehouse-active']) || '', /gudang aktif/i);
  assert.match(getProductPublishError(physicalProduct, [] ) || '', /gudang aktif/i);
  assert.match(getProductPublishError({ ...physicalProduct, weight_gram: 0 }, ['warehouse-active']) || '', /berat produk/i);
});

test('allows valid digital links without requiring a physical warehouse', () => {
  assert.equal(getProductPublishError({
    type: 'digital',
    name: 'E-book',
    price: 25000,
    warehouse_id: null,
    weight_gram: null,
    digital_link: 'https://example.com/download',
  }, []), null);
  assert.match(getProductPublishError({
    type: 'digital',
    name: 'E-book',
    price: 25000,
    warehouse_id: null,
    weight_gram: null,
    digital_link: 'javascript:alert(1)',
  }, []) || '', /tautan akses/i);
});

test('rejects unknown product types and invalid sale prices before publication', () => {
  assert.match(getProductPublishError({ ...physicalProduct, type: 'unknown' }, ['warehouse-active']) || '', /jenis produk/i);
  assert.match(getProductPublishError({ ...physicalProduct, price: 0 }, ['warehouse-active']) || '', /harga jual/i);
});
