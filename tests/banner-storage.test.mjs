import test from 'node:test';
import assert from 'node:assert/strict';
import { getOwnedBannerStoragePath } from '../lib/storefront/banner-storage.ts';

const owner = '123e4567-e89b-12d3-a456-426614174000';

test('extracts only a seller-owned banner object path from the products bucket', () => {
  const url = 'https://project.supabase.co/storage/v1/object/public/products/' + owner + '/banners/123e4567-e89b-12d3-a456-426614174001.webp';
  assert.equal(getOwnedBannerStoragePath(url, owner), owner + '/banners/123e4567-e89b-12d3-a456-426614174001.webp');
});

test('does not return paths for other sellers, other folders, external URLs, or traversal', () => {
  assert.equal(getOwnedBannerStoragePath('https://example.com/banner.png', owner), null);
  assert.equal(getOwnedBannerStoragePath('https://project.supabase.co/storage/v1/object/public/products/other/banners/123e4567-e89b-12d3-a456-426614174001.webp', owner), null);
  assert.equal(getOwnedBannerStoragePath('https://project.supabase.co/storage/v1/object/public/products/' + owner + '/products/123e4567-e89b-12d3-a456-426614174001.webp', owner), null);
  assert.equal(getOwnedBannerStoragePath('https://project.supabase.co/storage/v1/object/public/products/' + owner + '/banners/%2e%2e%2Fprivate.png', owner), null);
});
