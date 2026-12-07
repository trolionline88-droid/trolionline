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
