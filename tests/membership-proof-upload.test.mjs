import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = (path) => readFileSync(new URL('../' + path, import.meta.url), 'utf8');

test('membership proof upload authenticates seller and bounds multipart input before parsing', () => {
  const route = read('app/api/seller/membership-payment-proof/route.ts');
  assert.match(route, /session\\.auth\\.getUser\\(\\)/);
  assert.match(route, /MAX_PAYMENT_PROOF_SIZE \\+ 128 \\* 1024/);
  assert.ok(route.indexOf('if (total > maxBytes)') < route.indexOf('return new Request(request.url'));
  assert.match(route, /detectPaymentProofFile\\(bytes\\)/);
  assert.match(route, /contentType: detected\\.mime/);
});

test('membership proof upload never trusts client-provided amount, period or storage path', () => {
  const route = read('app/api/seller/membership-payment-proof/route.ts');
  assert.match(route, /seller_id: user\\.id/);
  assert.match(route, /public_platform_settings/);
  assert.match(route, /const amount = settings/);
  assert.match(route, /amount,/);
  assert.match(route, /period_days: 30/);
  assert.match(route, /const path = user\\.id \\+ '\\/' \\+ randomUUID\\(\\)/);
  assert.match(route, /await admin\\.storage\\.from\\('proofs'\\)\\.remove\\(\\[path\\]\\)/);
  assert.doesNotMatch(route, /form\\.get\\(['"]amount['"]\\)/);
  assert.doesNotMatch(route, /form\\.get\\(['"]proof_url['"]\\)/);
});

test('membership page submits proof to the authenticated server endpoint', () => {
  const page = read('app/seller/keanggotaan/page.tsx');
  assert.match(page, /fetch\\(['"]\\/api\\/seller\\/membership-payment-proof['"]/);
  assert.doesNotMatch(page, /storage\\.from\\(['"]proofs['"]\\)\\.upload/);
});
