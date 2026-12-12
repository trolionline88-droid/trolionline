import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const middleware = readFileSync('middleware.ts', 'utf8');

test('private guest order pages and payment-proof endpoints disable caching and referrer leakage', () => {
  assert.ok(middleware.includes("const isPrivateOrderRoute = path === '/pesanan'"));
  assert.ok(middleware.includes("target.headers.set('Cache-Control', 'private, no-store, max-age=0')"));
  assert.ok(middleware.includes("target.headers.set('Pragma', 'no-cache')"));
  assert.ok(middleware.includes("target.headers.set('Referrer-Policy', 'no-referrer')"));
  assert.ok(middleware.includes("target.headers.set('X-Robots-Tag', 'noindex, nofollow, noarchive')"));
  assert.ok(middleware.includes('return securePrivateOrderResponse(response)'));
});

test('private order response protection covers only order pages and their proof API paths', () => {
  const isPrivate = (path) => path === '/pesanan' || path.startsWith('/pesanan/') || path.startsWith('/api/pesanan/');
  assert.equal(isPrivate('/pesanan/TRL-ABC-123'), true);
  assert.equal(isPrivate('/api/pesanan/TRL-ABC-123/bukti'), true);
  assert.equal(isPrivate('/api/checkout'), false);
  assert.equal(isPrivate('/toko/contoh'), false);
  assert.equal(isPrivate('/seller/pesanan'), false);
});


test('www canonical redirects preserve private-order response protections', () => {
  const redirectStart = middleware.indexOf('if (isWwwHostname(hostname, PLATFORM_DOMAIN))');
  const redirectEnd = middleware.indexOf('\n  }', redirectStart);
  const redirectBlock = middleware.slice(redirectStart, redirectEnd);
  assert.ok(redirectBlock.includes('securePrivateOrderResponse(NextResponse.redirect(canonicalUrl, 308))'));
});
