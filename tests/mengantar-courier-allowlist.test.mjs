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


test('Mengantar cargo service variants are normalized to supported base couriers and retained only above provider minimum weight',async()=>{
  for (const path of [
    'app/api/seller/mengantar/estimate/route.ts',
    'app/api/admin/mengantar/estimate/route.ts',
    'app/api/admin/mengantar/order/route.ts',
  ]) {
    const source = path === 'app/api/seller/mengantar/estimate/route.ts'
      ? await readFile(new URL('../' + path, import.meta.url), 'utf8')
      : path === 'app/api/admin/mengantar/estimate/route.ts'
        ? await readFile(new URL('../' + path, import.meta.url), 'utf8')
        : route;
    assert.match(source, /cargo=\/cargo\$\/i\.test\(raw\)\|\|\/cargo\$\/i\.test\(key\)\|\|v\.cargo===true/);
    assert.match(source, /minimumWeightCargo/);
    assert.match(source, /cargoEstimatedSpecialPrice/);
  }
  const seller = await readFile(new URL('../app/api/seller/mengantar/estimate/route.ts', import.meta.url), 'utf8');
  assert.match(seller, /!rate\.cargo\|\|kg>=Math\.max\(0,rate\.minimumWeightCargo\)/);
  const booking = await readFile(new URL('../app/api/admin/mengantar/order/route.ts', import.meta.url), 'utf8');
  assert.match(booking, /\.\.\.\(group\.rate\.cargo\?\{cargo:true\}:\{\}\)/);
  assert.match(booking, /cargo:group\.rate\.cargo/);
});

test('seller shipping estimates and revalidation use the registered Mengantar pickup id as origin', async () => {
  const seller = await readFile(new URL('../app/api/seller/mengantar/estimate/route.ts', import.meta.url), 'utf8');
  assert.match(seller, /estimate\(warehouse\.mengantar_address_id,ctx\.order\.buyer_address_region_id,kg,apiKey\)/);
  assert.match(seller, /estimate\(warehouse\.mengantar_address_id!,ctx\.order\.buyer_address_region_id!,kg,apiKey\)/);
  assert.doesNotMatch(seller, /estimate\(warehouse\.address_region_id!?\s*,ctx\.order\.buyer_address_region_id/);
});
