import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = (path) => readFileSync(new URL('../' + path, import.meta.url), 'utf8');

test('membership proof upload authenticates seller and bounds multipart input before parsing', () => {
  const route = read('app/api/seller/membership-payment-proof/route.ts');
  assert.ok(route.includes('session.auth.getUser()'));
  assert.ok(route.includes('MAX_PAYMENT_PROOF_SIZE + 128 * 1024'));
  assert.match(route, /!\/\^\\d\+\$\//);
  assert.ok(route.indexOf('if (total > maxBytes)') < route.indexOf('return new Request(request.url'));
  assert.ok(route.includes('detectPaymentProofFile(bytes)'));
  assert.ok(route.includes('contentType: detected.mime'));
});

test('membership proof upload never trusts client-provided amount, period or storage path', () => {
  const route = read('app/api/seller/membership-payment-proof/route.ts');
  assert.ok(route.includes('seller_id: user.id'));
  assert.ok(route.includes('public_platform_settings'));
  assert.ok(route.includes('const amount = settings'));
  assert.ok(route.includes('amount,'));
  assert.ok(route.includes('period_days: 30'));
  assert.ok(route.includes("const path = user.id + '/' + randomUUID()"));
  assert.ok(route.includes("await admin.storage.from('proofs').remove([path])"));
  assert.ok(!route.includes("form.get('amount')"));
  assert.ok(!route.includes("form.get('proof_url')"));
});

test('membership page submits proof to the authenticated server endpoint', () => {
  const page = read('app/seller/keanggotaan/page.tsx');
  assert.ok(page.includes("fetch('/api/seller/membership-payment-proof'"));
  assert.ok(!page.includes("storage.from('proofs').upload"));
});
