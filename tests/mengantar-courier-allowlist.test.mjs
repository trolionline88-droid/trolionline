import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const route = await readFile(new URL('../app/api/admin/mengantar/order/route.ts', import.meta.url), 'utf8');
const estimate = await readFile(new URL('../app/api/admin/mengantar/estimate/route.ts', import.meta.url), 'utf8');

test('shipment creation accepts valid provider courier codes without a stale static allowlist', () => {
  assert.match(route, /const validCourierCode=\(value:string\)=>\/\^\[a-z0-9\]\[a-z0-9_-\]\{1,39\}\$\/i\.test\(value\)/);
  assert.doesNotMatch(route, /SUPPORTED_COURIERS\.has/);
  assert.match(route, /!validCourierCode\(x\.courier\)/);
  assert.match(estimate, /ALLOWED_COURIERS\.get\(base\.toLowerCase\(\)\)\|\|base\.toUpperCase\(\)/);
  assert.match(estimate, /x\.courier!=='UNKNOWN'/);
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

test('checkout and seller shipping estimates use the Mengantar address-search origin id, not the registered pickup address id', async () => {
  const seller = await readFile(new URL('../app/api/seller/mengantar/estimate/route.ts', import.meta.url), 'utf8');
  const checkout = await readFile(new URL('../lib/mengantar/checkout-estimate.ts', import.meta.url), 'utf8');
  assert.match(seller, /estimate\(warehouse\.address_region_id,ctx\.order\.buyer_address_region_id,kg,apiKey\)/);
  assert.match(seller, /estimate\(warehouse\.address_region_id!,ctx\.order\.buyer_address_region_id!,kg,apiKey\)/);
  assert.doesNotMatch(seller, /estimate\(warehouse\.mengantar_address_id!?\s*,ctx\.order\.buyer_address_region_id/);
  assert.match(checkout, /endpoint\.searchParams\.set\('origin_id',warehouse\.address_region_id\)/);
  assert.doesNotMatch(checkout, /set\('origin_id',warehouse\.mengantar_address_id\)/);
  assert.match(checkout, /select\('id,name,is_active,address_region_id,mengantar_address_id'\)/);
});
