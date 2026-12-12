import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const sql=readFileSync('sql/20261207-tighten-private-rpc-execute.sql','utf8');

test('privileged private RPCs are never executable by anonymous clients',()=>{
  assert.match(sql,/REVOKE ALL ON FUNCTION private\.admin_review_withdrawal\(uuid,text,text\) FROM PUBLIC, anon/i);
  assert.match(sql,/REVOKE ALL ON FUNCTION private\.request_withdrawal\(bigint\) FROM PUBLIC, anon/i);
  assert.match(sql,/GRANT EXECUTE ON FUNCTION private\.admin_review_withdrawal\(uuid,text,text\) TO authenticated/i);
  assert.match(sql,/GRANT EXECUTE ON FUNCTION private\.request_withdrawal\(bigint\) TO authenticated/i);
});
test('trigger-only functions do not expose anonymous execute grants',()=>{
  assert.match(sql,/REVOKE ALL ON FUNCTION private\.enforce_stock_not_below_reserved\(\) FROM PUBLIC, anon/i);
  assert.match(sql,/REVOKE ALL ON FUNCTION private\.enforce_warehouse_limit\(\) FROM PUBLIC, anon/i);
});

const wrapperMigration=readFileSync('supabase/migrations/20261211193000_harden_security_definer_public_wrappers.sql','utf8');

test('public RPC wrappers are invoker-only and privileged implementations stay private',()=>{
  assert.match(wrapperMigration,/create or replace function public\.seller_save_dropship_resi[\s\S]*?language sql[\s\S]*?select private\.seller_save_dropship_resi/i);
  assert.match(wrapperMigration,/create or replace function public\.admin_review_seller_domain[\s\S]*?language sql[\s\S]*?select private\.admin_review_seller_domain/i);
  assert.match(wrapperMigration,/revoke all on function public\.seller_save_dropship_resi\(uuid,text\) from public, anon/i);
  assert.match(wrapperMigration,/revoke all on function private\.seller_save_dropship_resi\(uuid,text\) from public, anon/i);
  assert.match(wrapperMigration,/grant execute on function private\.seller_save_dropship_resi\(uuid,text\) to authenticated/i);
  assert.doesNotMatch(wrapperMigration,/create or replace function public\.(?:seller_save_dropship_resi|admin_review_seller_domain)[\s\S]*?security definer/i);
});


test('seller domain status trigger is not callable as an RPC by API roles and uses an empty search path',()=>{
  const migration=readFileSync('supabase/migrations/20261211203000_harden_domain_status_trigger_function.sql','utf8');
  assert.match(migration,/alter function private\.protect_seller_custom_domain_status\(\)\s+set search_path = ''/i);
  assert.match(migration,/revoke all on function private\.protect_seller_custom_domain_status\(\)\s+from public, anon, authenticated/i);
});

const loginRoute=readFileSync('app/api/auth/login/route.ts','utf8');
const loginRateMigration=readFileSync('supabase/migrations/20261211230000_add_durable_login_rate_limiting.sql','utf8');
test('login applies durable identifier and IP throttles before password authentication',()=>{
 assert.match(loginRoute,/consume_login_rate_limit/);
 assert.match(loginRoute,/p_limit:8/);
 assert.match(loginRoute,/p_limit:30/);
 assert.match(loginRoute,/status:429/);
 assert.match(loginRoute,/Retry-After/);
 assert.ok(loginRoute.indexOf('consume_login_rate_limit')<loginRoute.indexOf('signInWithPassword'));
 assert.match(loginRateMigration,/auth_login_rate_limits/);
 assert.match(loginRateMigration,/set search_path = ''/);
 assert.match(loginRateMigration,/grant execute on function public/);
});

const adminClient=readFileSync('lib/supabase/admin.ts','utf8');
test('service-role Supabase client module is explicitly server-only',()=>{
  assert.match(adminClient,/^import ['"]server-only['"]/);
  assert.doesNotMatch(adminClient,/['"]use client['"]/);
});

const warehousePickupMigration=readFileSync('supabase/migrations/20261212134000_grant_service_role_warehouse_pickup_access.sql','utf8');
test('Mengantar pickup server role can read and save the warehouse provider address ID',()=>{
 assert.match(warehousePickupMigration,/grant select, update on table public\.warehouses to service_role/i);
});
