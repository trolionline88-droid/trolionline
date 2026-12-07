import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const route = await readFile(new URL('../app/api/seller/mengantar/track/route.ts', import.meta.url), 'utf8');
const component = await readFile(new URL('../components/seller-order-tracking.tsx', import.meta.url), 'utf8');

test('seller tracking endpoint scopes every lookup to the authenticated seller', () => {
  assert.match(route, /\.eq\('store_id',user\.id\)/);
  assert.match(route, /Silakan masuk terlebih dahulu/);
  assert.match(route, /Bukan milik toko Anda|bukan milik toko Anda/i);
  assert.match(route, /Cache-Control':'private, no-store/);
});

test('seller order page exposes a tracking-history control for shipments with a resi', () => {
  assert.match(component, /shipments\.some\(x=>!!x\.resi\)/);
  assert.match(component, /Lihat riwayat pengiriman/);
  assert.match(component, /Riwayat pelacakan per gudang/);
});
