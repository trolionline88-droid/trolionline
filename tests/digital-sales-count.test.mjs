import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const migration = readFileSync('supabase/migrations/20261212150000_fix_digital_sales_count_on_legacy_orders.sql', 'utf8');

test('mixed legacy orders count digital sales only in the shared digital-sales block', () => {
  const legacyStart = migration.indexOf('-- Legacy order without reservations');
  const legacyEnd = migration.indexOf('-- Count digital sales without changing physical inventory.', legacyStart);
  assert.ok(legacyStart >= 0 && legacyEnd > legacyStart);
  const legacyBlock = migration.slice(legacyStart, legacyEnd);
  assert.match(legacyBlock, /Digital sales are counted once/);
  const digitalBranch = legacyBlock.slice(legacyBlock.indexOf('then'), legacyBlock.indexOf("elsif nullif(v_item->>'variant_id'"));
  assert.doesNotMatch(digitalBranch, /set sold_count=/);
  const digitalBlock = migration.slice(legacyEnd);
  assert.match(digitalBlock, /set sold_count=coalesce\(sold_count,0\)\+v_digital_item\.quantity/);
  assert.equal((digitalBlock.match(/set sold_count=coalesce\(sold_count,0\)\+v_digital_item\.quantity/g) || []).length, 1);
});

test('digital legacy items still bypass physical stock deductions', () => {
  const legacyStart = migration.indexOf('-- Legacy order without reservations');
  const legacyEnd = migration.indexOf('-- Count digital sales without changing physical inventory.', legacyStart);
  const legacyBlock = migration.slice(legacyStart, legacyEnd);
  assert.match(legacyBlock, /if exists\([\s\S]*?type,'fisik'\)='digital'\) then[\s\S]*?null;/);
  assert.match(legacyBlock, /coalesce\(type,'fisik'\)<>'digital'/);
});
