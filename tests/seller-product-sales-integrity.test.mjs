import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const page = readFileSync('app/seller/produk/page.tsx', 'utf8');

test('seller product form cannot manually change sales counters', () => {
  assert.ok(!page.includes('setSoldCount'));
  assert.ok(!page.includes('value={soldCount}'));
  assert.ok(!page.includes('Jumlah terjual'));
});

test('seller product updates preserve database-maintained sold_count', () => {
  const valuesStart = page.indexOf('const values = {');
  const valuesEnd = page.indexOf('\n    };', valuesStart);
  assert.ok(valuesStart >= 0 && valuesEnd > valuesStart);
  const values = page.slice(valuesStart, valuesEnd);
  assert.ok(!values.includes('sold_count'));
  assert.ok(page.includes(".select('id,type,allow_cod,modal_price,reseller_price,reseller_min_qty,reseller_tiers,show_reseller_price,sold_count"));
});


test('seller Product Saya excludes imported dropship products while keeping the dedicated dropship list', () => {
  assert.ok(page.includes(".is('source_dropship_product_id', null)"));
  const dropshipPage = readFileSync('app/seller/produk-dropship/page.tsx', 'utf8');
  assert.ok(dropshipPage.includes(".not('source_dropship_product_id','is',null)"));
});
