import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const route = await readFile(new URL('../app/api/admin/mengantar/pay-unpaid/route.ts', import.meta.url), 'utf8');

test('unpaid warehouse batches can be paid when the parent shipment is partially failed', () => {
  assert.match(route, /in\('mengantar_request_state',\s*\['created_unpaid','failed'\]\)/);
  assert.match(route, /const anyFailed=all\.some\(x=>x\.request_state==='failed'\)/);
  assert.match(route, /const parentState=anyFailed\?'failed':allPaid\?'created':anySubmitting\?'submitting':'created_unpaid'/);
});

test('a partial failure remains retryable after other warehouse batches are paid', () => {
  const parentState = (all, allPaid, anySubmitting) => all.some(x => x.request_state === 'failed') ? 'failed' : allPaid ? 'created' : anySubmitting ? 'submitting' : 'created_unpaid';
  assert.equal(parentState([{request_state:'created'},{request_state:'failed'}], false, false), 'failed');
  assert.equal(parentState([{request_state:'created'},{request_state:'created'}], true, false), 'created');
  assert.equal(parentState([{request_state:'created_unpaid'},{request_state:'created'}], false, false), 'created_unpaid');
});


test('cargo service selection is stored per warehouse and defaults safely for existing shipment rows', async () => {
  const migration = await readFile(new URL('../supabase/migrations/20261211213000_add_mengantar_cargo_shipment_option.sql', import.meta.url), 'utf8');
  const booking = await readFile(new URL('../app/api/admin/mengantar/order/route.ts', import.meta.url), 'utf8');
  const seller = await readFile(new URL('../app/api/seller/mengantar/estimate/route.ts', import.meta.url), 'utf8');
  assert.match(migration, /add column if not exists cargo boolean not null default false/i);
  assert.match(booking, /cargo:group\.rate\.cargo/);
  assert.match(booking, /group\.rate\.cargo\?\{cargo:true\}:\{\}/);
  assert.match(seller, /cargo:rate\.cargo/);
});
