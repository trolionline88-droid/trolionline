import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const sql = readFileSync(new URL('../sql/20261208-digital-payment-review-fix.sql', import.meta.url), 'utf8');

test('legacy mixed orders skip digital sold_count in the physical stock loop', () => {
  const digitalBranchStart = sql.indexOf('if exists(select 1 from public.products');
  const variantBranchStart = sql.indexOf("elsif nullif(v_item->>'variant_id'", digitalBranchStart);
  assert.ok(digitalBranchStart >= 0 && variantBranchStart > digitalBranchStart);
  const digitalBranch = sql.slice(digitalBranchStart, variantBranchStart);
  assert.match(digitalBranch, /type,'fisik'\)='digital'\) then[\s\S]*?null;/);
  assert.doesNotMatch(digitalBranch, /set sold_count=/);
});

test('digital sales are counted once in the shared block without physical stock deduction', () => {
  const digitalLoopStart = sql.indexOf('for v_digital_item in');
  assert.ok(digitalLoopStart >= 0);
  const digitalBlock = sql.slice(digitalLoopStart);
  assert.equal((digitalBlock.match(/set sold_count=coalesce\(sold_count,0\)\+v_digital_item\.quantity/g) || []).length, 1);
  assert.match(sql, /coalesce\(type,'fisik'\)<>'digital'/);
  assert.match(sql, /v_all_reservation_count/);
});
