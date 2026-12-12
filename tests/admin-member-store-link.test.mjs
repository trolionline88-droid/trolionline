import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const page=readFileSync(new URL('../app/admin/page.tsx',import.meta.url),'utf8');
const actions=readFileSync(new URL('../app/admin/actions.tsx',import.meta.url),'utf8');

test('admin member query includes store slug used by the member detail action',()=>{
  assert.match(page,/type SellerRecord=\{[^}]*store_slug:string\|null/);
  assert.match(page,/select\('id,store_name,store_slug,email,phone,seller_status/);
  assert.match(actions,/detail\.store_slug&&/);
  assert.match(actions,/href=\{'\/toko\/'.*detail\.store_slug/);
});
