import test from 'node:test';
import assert from 'node:assert/strict';
import { MAX_UNIT_AMOUNT_CENTS, parsePreviewRequest } from '../server/contract.mjs';

test('preview request accepts integer cents within the supported range', () => {
  assert.equal(parsePreviewRequest({ proposedUnitAmountCents: 2500 }), 2500);
  assert.equal(parsePreviewRequest({ proposedUnitAmountCents: MAX_UNIT_AMOUNT_CENTS }), MAX_UNIT_AMOUNT_CENTS);
});

test('preview request rejects malformed and unsafe amounts', () => {
  for (const value of [undefined, null, 0, -1, 10.5, '2500', Number.MAX_SAFE_INTEGER + 1, MAX_UNIT_AMOUNT_CENTS + 1]) {
    assert.throws(() => parsePreviewRequest({ proposedUnitAmountCents: value }), { code: 'INVALID_PROPOSED_PRICE' });
  }
  assert.throws(() => parsePreviewRequest(null), { code: 'INVALID_PROPOSED_PRICE' });
  assert.throws(() => parsePreviewRequest({ proposedUnitAmountCents: 2500, customers: [] }), { code: 'INVALID_PROPOSED_PRICE' });
});
