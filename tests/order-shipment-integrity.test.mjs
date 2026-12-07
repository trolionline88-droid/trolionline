import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const audit = readFileSync('sql/tests/order-shipment-integrity-audit.sql', 'utf8');

test('read-only integrity audit covers order, shipment, warehouse ownership and state invariants', () => {
  for (const invariant of [
    'orders_without_store',
    'shipments_without_order',
    'shipments_without_warehouse',
    'active_products_without_active_owned_warehouse',
    'orders_with_unknown_status',
    'shipments_with_unknown_request_state',
  ]) assert.ok(audit.includes(invariant), 'missing integrity check: ' + invariant);
  assert.doesNotMatch(audit, /\b(insert|update|delete|truncate|drop|alter)\s+/i);
});
