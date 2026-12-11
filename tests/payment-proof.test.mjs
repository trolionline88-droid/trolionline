import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { detectPaymentProofFile, MAX_PAYMENT_PROOF_SIZE } from '../lib/commerce/payment-proof.ts';

test('menerima signature JPG, PNG, WEBP, dan PDF yang benar', () => {
  assert.deepEqual(detectPaymentProofFile(Uint8Array.from([0xff,0xd8,0xff,0x00])), {ext:'jpg',mime:'image/jpeg'});
  assert.deepEqual(detectPaymentProofFile(Uint8Array.from([137,80,78,71,13,10,26,10])), {ext:'png',mime:'image/png'});
  assert.deepEqual(detectPaymentProofFile(Uint8Array.from([82,73,70,70,0,0,0,0,87,69,66,80])), {ext:'webp',mime:'image/webp'});
  assert.deepEqual(detectPaymentProofFile(new TextEncoder().encode('%PDF-1.7')), {ext:'pdf',mime:'application/pdf'});
});

test('menolak signature palsu, file kosong, dan signature terpotong', () => {
  assert.equal(detectPaymentProofFile(new Uint8Array()), null);
  assert.equal(detectPaymentProofFile(new TextEncoder().encode('bukan gambar')), null);
  assert.equal(detectPaymentProofFile(Uint8Array.from([137,80,78,71])), null);
  assert.equal(detectPaymentProofFile(new TextEncoder().encode('%PD')), null);
});

test('batas unggah bukti transfer adalah 5 MB', () => {
  assert.equal(MAX_PAYMENT_PROOF_SIZE, 5 * 1024 * 1024);
});

import { canSubmitOrderPaymentProof } from '../lib/commerce/payment-proof.ts';

test('pembeli dapat mengirim ulang bukti setelah penjual menolak bukti sebelumnya', () => {
  assert.equal(canSubmitOrderPaymentProof({ status: 'awaiting_payment', payment_status: 'awaiting_transfer' }), true);
  assert.equal(canSubmitOrderPaymentProof({ status: 'payment_rejected', payment_status: 'rejected' }), true);
  assert.equal(canSubmitOrderPaymentProof({ status: 'awaiting_payment', payment_status: 'proof_submitted' }), false);
  assert.equal(canSubmitOrderPaymentProof({ status: 'processing', payment_status: 'verified' }), false);
  assert.equal(canSubmitOrderPaymentProof({ status: 'cancelled', payment_status: 'rejected' }), false);
});


test('payment proof endpoint bounds streamed multipart body before parsing form data',()=>{
  const route=readFileSync('app/api/pesanan/[code]/bukti/route.ts','utf8');
  assert.match(route,/request\.body\?\.getReader\(\)/);
  assert.match(route,/const maxBytes = MAX_PAYMENT_PROOF_SIZE \+ 128 \* 1024/);
  assert.match(route,/if \(total > maxBytes\)/);
  assert.ok(route.indexOf('if (total > maxBytes)') < route.indexOf('return boundedRequest.formData()'));
  assert.match(route,/if \(!form\).*status: 413/);
});
