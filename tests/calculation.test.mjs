import test from 'node:test';
import assert from 'node:assert/strict';
import { calculateInvoiceCents } from '../server/calculation.mjs';

test('preserves licensed quantity for the multi-seat customer', () => {
  assert.equal(calculateInvoiceCents(2000, 8), 16000);
  assert.equal(calculateInvoiceCents(2500, 8), 20000);
});

test('rounds a percentage discount once on the invoice line total', () => {
  assert.equal(calculateInvoiceCents(2000, 3, 15), 5100);
  assert.equal(calculateInvoiceCents(2500, 3, 15), 6375);
  assert.equal(calculateInvoiceCents(101, 2, 15), 172);
});

test('rejects invalid and unsafe calculation inputs', () => {
  for (const args of [[0, 1], [100, 0], [100, 1.5], [100, 1, 101], [100, 1, -1], [10_000_000, 100_000_000]]) {
    assert.throws(() => calculateInvoiceCents(...args), RangeError);
  }
});
