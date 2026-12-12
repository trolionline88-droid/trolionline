import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = (path) => readFileSync(new URL('../' + path, import.meta.url), 'utf8');

test('seller deposit proof endpoint authenticates and bounds upload before parsing', () => {
  const route = read('app/api/seller/deposit-proof/route.ts');
  assert.ok(route.includes('session.auth.getUser()'));
  assert.ok(route.includes('MAX_PAYMENT_PROOF_SIZE + 128 * 1024'));
  assert.ok(route.indexOf('if (total > maxBytes)') < route.indexOf('return new Request(request.url'));
  assert.ok(route.includes('detectPaymentProofFile(bytes)'));
});

test('seller deposit amount, purpose, owner and storage path are controlled server-side', () => {
  const route = read('app/api/seller/deposit-proof/route.ts');
  assert.ok(route.includes('Number(form.get(\'amount\'))'));
  assert.ok(route.includes("new Set(['shipping', 'insurance', 'platform_fee', 'other'])"));
  assert.ok(route.includes('seller_id: user.id'));
  assert.ok(route.includes('const path = user.id + \'/\' + randomUUID()'));
  assert.ok(route.includes('amount,'));
  assert.ok(route.includes('purpose,'));
  assert.ok(route.includes("await admin.storage.from('proofs').remove([path])"));
  assert.ok(!route.includes("form.get('seller_id')"));
  assert.ok(!route.includes("form.get('proof_url')"));
});

test('seller deposits no longer upload files or insert payment rows from the browser', () => {
  const page = read('app/seller/setoran/page.tsx');
  assert.ok(page.includes("fetch('/api/seller/deposit-proof'"));
  assert.ok(!page.includes("storage.from('proofs').upload"));
  assert.ok(!page.includes(".from('seller_deposits').insert"));
});
