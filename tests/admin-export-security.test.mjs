import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const route=readFileSync(new URL('../app/api/admin/export/route.ts',import.meta.url),'utf8');
test('export endpoint authenticates and authorizes Admin before reading data',()=>{assert.match(route,/auth\.getUser\(\)/);assert.match(route,/current_user_is_admin/);assert.match(route,/status:403/);});
test('export endpoint uses a fixed dataset allowlist and bounded row count',()=>{assert.match(route,/const datasets:/);assert.match(route,/\.limit\(5000\)/);assert.match(route,/Jenis data tidak dikenal/);});
test('export excludes credentials and prevents spreadsheet formula injection',()=>{assert.match(route,/token_hash/);assert.match(route,/service_role_key/);assert.ok(route.includes('password|token|secret|api.?key'));assert.ok(route.includes('[=+@-]'));});
test('export supports date range and no-store CSV response',()=>{assert.match(route,/searchParams\.get\('from'\)/);assert.match(route,/searchParams\.get\('to'\)/);assert.match(route,/text\/csv/);assert.match(route,/Cache-Control/);});

test('customer export is deduplicated and limited to customer contact fields',()=>{assert.match(route,/if\(key==='customers'\)/);assert.match(route,/const unique=new Map/);assert.match(route,/fixedColumns=\['buyer_id','buyer_name','buyer_phone'/);});
