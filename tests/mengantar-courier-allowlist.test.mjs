import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const route = await readFile(new URL('../app/api/admin/mengantar/order/route.ts', import.meta.url), 'utf8');
const estimate = await readFile(new URL('../app/api/admin/mengantar/estimate/route.ts', import.meta.url), 'utf8');

test('shipment creation only accepts couriers supported by Mengantar', () => {
  for (const code of ['jne','sicepat','sap','idexpress','jt','ninja','lion','anteraja']) {
    assert.ok(route.includes("'" + code + "'"));
    assert.ok(estimate.includes("['" + code + "'"));
  }
  assert.match(route, /SUPPORTED_COURIERS\.has\(value\.toLowerCase\(\)\)/);
  assert.match(route, /SUPPORTED_COURIERS\.has\(x\.courier\.toLowerCase\(\)\)/);
});

test('NON-COD rate selection keeps couriers that only reject COD', () => {
  assert.match(route, /unsupportedCod:v\.unsupported_cod===true/);
  assert.match(route, /!x\.unsupported/);
  assert.doesNotMatch(route, /!x\.unsupportedCod/);
  assert.match(estimate, /unsupportedCod:v\.unsupported_cod===true/);
  assert.match(estimate, /!x\.unsupported/);
  assert.doesNotMatch(estimate, /!x\.unsupportedCod/);
});
