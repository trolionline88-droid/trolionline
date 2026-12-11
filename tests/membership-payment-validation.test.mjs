import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = (path) => readFileSync(new URL('../' + path, import.meta.url), 'utf8');

test('membership payment inserts are validated against authenticated seller, current price and fixed 30-day term', () => {
  const migration = read('supabase/migrations/20261212120000_validate_membership_payment_submission.sql');
  assert.match(migration, /auth\.uid\(\) is null or new\.seller_id is distinct from auth\.uid\(\)/);
  assert.match(migration, /new\.period_days is distinct from 30/);
  assert.match(migration, /membership_promo_enabled\\s+then membership_price_promo\\s+else membership_price_regular/);
  assert.match(migration, /new\.amount is distinct from v_expected_amount/);
  assert.match(migration, /new\.proof_url not like new\.seller_id::text \|\| '\/%'/);
  assert.match(migration, /before insert on public\.membership_payments/);
});

test('membership renewal history displays prior submissions and disables duplicate pending submissions', () => {
  const page = read('app/seller/keanggotaan/page.tsx');
  assert.match(page, /\.from\('membership_payments'\)\.select\('id,amount,period_days,status,submitted_at,reviewed_at,review_note'\)/);
  assert.match(page, /\.order\('submitted_at',\{ascending:false\}\)\.limit\(50\)/);
  assert.match(page, /Riwayat pembayaran keanggotaan/);
  assert.match(page, /disabled=\{busy\|\|pending\|\|!banks\.length\}/);
});
