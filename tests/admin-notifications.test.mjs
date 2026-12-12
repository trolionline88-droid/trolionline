import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const source = readFileSync(new URL('../app/admin/notifikasi/page.tsx', import.meta.url), 'utf8');

test('admin notifications do not present seller registration as an approval queue', () => {
  assert.doesNotMatch(source, /seller_status/);
  assert.doesNotMatch(source, /Pendaftaran seller perlu diperiksa/);
  assert.match(source, /membership_payments/);
  assert.match(source, /seller_deposits/);
  assert.match(source, /Antrean pembayaran membership, setoran, dan pesanan/);
});
