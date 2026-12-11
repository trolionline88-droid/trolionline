import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const source = readFileSync(new URL('../app/seller/promo/page.tsx', import.meta.url), 'utf8');

test('resetting a seller promo form clears every promo mode and edit-only value', () => {
  const reset = source.match(/function resetForm\(\)\{([\s\S]*?)\n  \}/)?.[1];
  assert.ok(reset, 'shared resetForm handler exists');
  for (const setter of [
    "setKind('kupon')", "setName('')", "setCode('')", "setDiscountType('percent')",
    "setDiscountValue('10')", "setMinimumOrder('0')", "setMaxDiscount('')",
    'setSelectedProducts([])', "setStartsAt('')", "setEndsAt('')",
    "setFlashStock('10')", 'setEditingId(null)'
  ]) assert.ok(reset.includes(setter), 'reset includes ' + setter);
});

test('successful save and cancel both use the same complete reset handler', () => {
  assert.match(source, /resetForm\(\);\s*setNotice\(editingId\?/);
  assert.match(source, /onClick=\{\(\)=>\{resetForm\(\);setNotice\('Perubahan dibatalkan\./);
});
