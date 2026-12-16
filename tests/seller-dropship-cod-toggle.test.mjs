import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const source = readFileSync('components/dropship-workspace.tsx', 'utf8');

test('seller dropship catalog exposes a COD checkbox beside store price setting', () => {
  assert.ok(source.includes('Atur harga tampil di toko'));
  assert.ok(source.includes('>COD</label>'));
  assert.ok(source.includes('checked={Boolean(codOptions[p.id])}'));
});

test('COD preference is saved to the imported seller product and restored on load', () => {
  assert.ok(source.includes("select('source_dropship_product_id,allow_cod')"));
  assert.ok(source.includes('allow_cod:enabled'));
  assert.ok(source.includes('allow_cod:Boolean(codOptions[p.id])'));
});
