import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const sql=readFileSync(new URL('../sql/20261207-audit-admin-member-edits.sql',import.meta.url),'utf8');
test('admin member profile edits create audit records without storing private banking details',()=>{assert.match(sql,/private\.is_platform_admin\(\)/i);assert.match(sql,/admin_member_profile_updated/i);assert.match(sql,/store_name/);assert.match(sql,/phone_changed/);assert.match(sql,/seller_status/);assert.match(sql,/membership_status/);assert.doesNotMatch(sql,/bank_account_number|password|token/i);});
test('member audit trigger function is internal only',()=>{assert.match(sql,/revoke all on function private\.audit_admin_member_profile_update\(\) from public,anon,authenticated/i);assert.match(sql,/after update on public\.profiles/i);});

const adminPage=readFileSync(new URL('../app/admin/page.tsx',import.meta.url),'utf8');
const adminActions=readFileSync(new URL('../app/admin/actions.tsx',import.meta.url),'utf8');
test('admin dashboard loads the seller store slug required by the member detail store link',()=>{
 assert.match(adminPage,/type SellerRecord=\\{[^}]*store_slug:string\\|null/);
 assert.match(adminPage,/select\\('id,store_name,store_slug,email,phone,seller_status/);
 assert.match(adminActions,/detail\\.store_slug&&/);
 assert.match(adminActions,/href=\\{\\'\\/toko\\/\\'.*detail\\.store_slug/);
});
