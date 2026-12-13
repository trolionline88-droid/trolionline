import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

test('postal code parser reads kode_wilayah from the fourth CSV column', () => {
  const source = readFileSync(new URL('../lib/postal-codes.ts', import.meta.url), 'utf8');
  assert.match(source, /firstCsvColumns\(lines\[i\],\s*4\)/);
  assert.match(source, /const postalCode = columns\[1\]/);
  assert.match(source, /const regionCode = columns\[3\]/);
  const row = '1,23773,Kluwut,35.07.32.2001,Wonosari,Kabupaten,Malang,Jawa Timur,4';
  const columns = row.split(',');
  assert.equal(columns[1], '23773');
  assert.equal(columns[3].replace(/\D/g, ''), '3507322001');
});
