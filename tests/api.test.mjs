import test from 'node:test';
import assert from 'node:assert/strict';
import { handleApiRequest } from '../server/api.mjs';

test('preview route returns supported and unsupported customer results', () => {
  const result = handleApiRequest({ method: 'POST', pathname: '/api/previews', body: { proposedUnitAmountCents: 2500 } });
  assert.equal(result.status, 200);
  assert.equal(result.body.rows.length, 7);
  assert.equal(result.body.totals.includedCount, 6);
});

test('proposal errors are request failures, not customer warnings', () => {
  const result = handleApiRequest({ method: 'POST', pathname: '/api/previews', body: { proposedUnitAmountCents: 0 } });
  assert.equal(result.status, 400);
  assert.equal(result.body.error.code, 'INVALID_PROPOSED_PRICE');
});

test('unknown routes and wrong methods have distinct statuses', () => {
  assert.equal(handleApiRequest({ method: 'POST', pathname: '/api/missing', body: {} }).status, 404);
  const wrongMethod = handleApiRequest({ method: 'GET', pathname: '/api/previews' });
  assert.equal(wrongMethod.status, 405);
  assert.equal(wrongMethod.headers.Allow, 'POST');
});
