import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const route = readFileSync('app/api/checkout/route.ts', 'utf8');

test('failed checkout attempts retain an auditable cancelled order instead of deleting it', () => {
  assert.doesNotMatch(route, /from\('orders'\)\.delete\(/);
  assert.match(route, /status:'cancelled',note:'Checkout otomatis dibatalkan karena stok berubah/);
  assert.match(route, /status:'cancelled',note:'Checkout otomatis dibatalkan karena tautan akses/);
  assert.match(route, /order_checkout_stock_rejected/);
  assert.match(route, /order_checkout_token_failed/);
});

test('a checkout token failure releases the stock reservation before leaving the order cancelled', () => {
  const release = route.indexOf("from('order_stock_reservations').update({released_at:new Date().toISOString()})");
  const cancel = route.indexOf("status:'cancelled',note:'Checkout otomatis dibatalkan karena tautan akses");
  assert.ok(release >= 0, 'reservation release must be present');
  assert.ok(cancel > release, 'order cancellation follows reservation release');
  assert.match(route, /stock_released:!releaseError/);
});

test('stock reservation failure does not expose an order access token', () => {
  assert.match(route, /if\(reservationError\)[\s\S]*?status:409/);
  assert.match(route, /return NextResponse\.json\(\{ok:true,id:order\.id,code:order\.code,total:order\.total,discount,trackingToken:accessToken\}\)/);
});
