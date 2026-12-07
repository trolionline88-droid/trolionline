import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const sql=readFileSync(new URL('../sql/20261207-grant-authenticated-access-through-rls.sql',import.meta.url),'utf8');
test('interactive app tables receive only the operations required by their RLS policies',()=>{for(const table of ['profiles','products','warehouses','dropship_categories','dropship_products','dropship_orders','orders','membership_payments','seller_deposits','order_payment_submissions','store_banners'])assert.match(sql,new RegExp('grant select.*public\\.'+table+' to authenticated','i'));});
test('no broad DELETE or anonymous grants are introduced',()=>{assert.doesNotMatch(sql,/grant[^;]*delete/i);assert.doesNotMatch(sql,/to anon/i);});
test('server-only credential and reservation tables remain ungranted',()=>{for(const table of ['platform_admins','order_access_tokens','order_stock_reservations'])assert.doesNotMatch(sql,new RegExp('grant[^;]*public\\.'+table+'\\b','i'));});

test('seller catalog can read only active dropship categories',()=>{const policy=readFileSync(new URL('../sql/20261207-active-dropship-category-read-policy.sql',import.meta.url),'utf8');assert.match(policy,/for select to authenticated/i);assert.match(policy,/is_active=true/i);assert.match(policy,/private\.is_platform_admin\(\)/i);});
