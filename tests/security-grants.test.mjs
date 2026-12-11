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
