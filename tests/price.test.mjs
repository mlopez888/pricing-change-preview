import test from 'node:test';
import assert from 'node:assert/strict';
import { centsFromPrice, percentChangeLabel } from '../src/price.mjs';

test('converts typed dollars to exact integer cents', () => {
  assert.equal(centsFromPrice('25'), 2500);
  assert.equal(centsFromPrice('25.5'), 2550);
  assert.equal(centsFromPrice('0.01'), 1);
  assert.equal(centsFromPrice('100000.00'), 10_000_000);
});

test('rejects incomplete, nonpositive, and out-of-range prices', () => {
  for (const text of ['', '0', '-1', '25.001', 'abc', '100000.01', '01', '.5']) {
    assert.equal(centsFromPrice(text), null, text);
  }
});

test('shows fractional percent changes instead of zero for one-cent differences', () => {
  assert.equal(percentChangeLabel(2000, 2001), '+0.05%');
  assert.equal(percentChangeLabel(2000, 1999), '−0.05%');
  assert.equal(percentChangeLabel(2000, 2500), '+25%');
  assert.equal(percentChangeLabel(2000, 2000), '0%');
});
