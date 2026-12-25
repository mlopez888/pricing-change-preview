import test from 'node:test';
import assert from 'node:assert/strict';
import { createPreview } from '../server/preview.mjs';
import { scenario } from '../server/scenario.mjs';

test('seeded preview preserves the six supported cases and excludes the coupon case', () => {
  const preview = createPreview({ proposedUnitAmountCents: 2500 });
  assert.equal(preview.operation, 'next_invoice_price_review');
  assert.match(preview.snapshotId, /^sha256:[0-9a-f]{64}$/);
  assert.deepEqual(preview.provenance, { kind: 'simulated', verifiedByStripe: false });
  assert.equal(preview.asOfDate, '2025-06-01');
  assert.equal(preview.totals.includedCount, 6);
  assert.equal(preview.totals.excludedCount, 1);
  assert.equal(preview.totals.deltaCents, 9400);
  const fieldnotes = preview.rows.find(row => row.customerId === 'fieldnotes');
  assert.equal(fieldnotes.input.quantity, 8);
  assert.equal(fieldnotes.currentAmountCents, 16000);
  assert.equal(fieldnotes.proposedAmountCents, 20000);
  const coupon = preview.rows.find(row => row.customerId === 'beacon');
  assert.equal(coupon.status, 'unsupported');
  assert.equal(coupon.currentAmountCents, 1500);
  assert.equal(coupon.proposedAmountCents, null);
  assert.equal(coupon.deltaCents, null);
  assert.equal(coupon.warnings[0].code, 'FIXED_AMOUNT_COUPON_UNSUPPORTED');
});

test('discount explanations and deterministic proposal changes', () => {
  const preview = createPreview({ proposedUnitAmountCents: 3000 });
  assert.equal(preview.totals.deltaCents, 18800);
  assert.equal(preview.rows.find(row => row.customerId === 'common-ground').warnings[0].code, 'PERCENT_DISCOUNT_APPLIED');
  assert.deepEqual(preview, createPreview({ proposedUnitAmountCents: 3000 }));
  assert.notEqual(preview.snapshotId, createPreview({ proposedUnitAmountCents: 2500 }).snapshotId);
});

test('snapshot id changes when a seeded cohort input changes', () => {
  const baseline = createPreview({ proposedUnitAmountCents: 2500 });
  const revisedScenario = { ...scenario, customers: [{ ...scenario.customers[0], quantity: 2 }, ...scenario.customers.slice(1)] };
  assert.notEqual(createPreview({ proposedUnitAmountCents: 2500 }, revisedScenario).snapshotId, baseline.snapshotId);
});

test('unsupported tax case has no proposed amount and is excluded from totals', () => {
  const taxScenario = { ...scenario, customers: [{ ...scenario.customers[0], taxMode: 'automatic' }] };
  const preview = createPreview({ proposedUnitAmountCents: 2500 }, taxScenario);
  assert.equal(preview.rows[0].status, 'unsupported');
  assert.equal(preview.rows[0].proposedAmountCents, null);
  assert.equal(preview.totals.includedCount, 0);
  assert.equal(preview.totals.deltaCents, 0);
});
