import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const sql=readFileSync(new URL('../sql/20261207-enforce-active-dropship-supplier.sql',import.meta.url),'utf8');
test('dropship order requires an active supplier and catalog product',()=>{assert.match(sql,/v_product\.warehouse_id is null/i);assert.match(sql,/kind='supplier' and owner_id is null/i);assert.match(sql,/not coalesce\(v_supplier_active,false\)/i);});
test('deactivating supplier moves linked products to draft without deleting them',()=>{assert.match(sql,/set is_active=false,status='draft'/i);assert.match(sql,/where warehouse_id=new\.id/i);assert.doesNotMatch(sql,/delete\s+from\s+public\.dropship_products/i);});
test('admin supplier warehouses bypass seller warehouse quota only for platform admins',()=>{assert.match(sql,/new\.kind='supplier' and private\.is_platform_admin\(\)/i);assert.match(sql,/warehouse owner is required/i);});
test('privileged function is not executable by public or anon',()=>{assert.match(sql,/revoke all on function private\.place_dropship_order\(uuid,integer,bigint\) from public,anon,authenticated/i);assert.match(sql,/grant execute on function private\.place_dropship_order\(uuid,integer,bigint\) to authenticated/i);});
