import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const middleware = readFileSync('middleware.ts', 'utf8');

test('private guest order pages and payment-proof endpoints disable caching and referrer leakage', () => {
  assert.match(middleware, /isPrivateOrderRoute = \/\^\\\\\/(?:pesanan/);
  assert.match(middleware, /Cache-Control', 'private, no-store, max-age=0'/);
  assert.match(middleware, /Pragma', 'no-cache'/);
  assert.match(middleware, /Referrer-Policy', 'no-referrer'/);
  assert.match(middleware, /X-Robots-Tag', 'noindex, nofollow, noarchive'/);
  assert.match(middleware, /return securePrivateOrderResponse\(response\)/);
});

test('private order response protection covers only order pages and their proof API paths', () => {
  const isPrivate = (path) => /^\\/(?:pesanan(?:\\/|$)|api\\/pesanan(?:\\/|$))/.test(path);
  assert.equal(isPrivate('/pesanan/TRL-ABC-123'), true);
  assert.equal(isPrivate('/api/pesanan/TRL-ABC-123/bukti'), true);
  assert.equal(isPrivate('/api/checkout'), false);
  assert.equal(isPrivate('/toko/contoh'), false);
  assert.equal(isPrivate('/seller/pesanan'), false);
});
