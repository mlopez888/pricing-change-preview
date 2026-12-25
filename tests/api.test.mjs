import test from 'node:test';
import assert from 'node:assert/strict';
import { handleApiRequest } from '../server/api.mjs';
import { ReviewStore } from '../server/reviews.mjs';
import { createPreview } from '../server/preview.mjs';

test('preview route returns supported and unsupported customer results', () => {
  const result = handleApiRequest({ method: 'POST', pathname: '/api/previews', body: { proposedUnitAmountCents: 2500 } });
  assert.equal(result.status, 200);
  assert.equal(result.body.rows.length, 7);
  assert.equal(result.body.totals.includedCount, 6);
});

test('review routes save, replay, and retrieve an immutable snapshot', () => {
  const store = new ReviewStore(':memory:');
  const preview = createPreview({ proposedUnitAmountCents: 2500 });
  const body = { proposedUnitAmountCents: 2500, snapshotId: preview.snapshotId, decision: 'approve', rationale: 'Reviewed the impact.', idempotencyKey: '11111111-1111-4111-8111-111111111111' };
  assert.deepEqual(handleApiRequest({ method: 'GET', pathname: '/api/reviews/latest', store }).body, { review: null });
  const first = handleApiRequest({ method: 'POST', pathname: '/api/reviews', body, store });
  assert.equal(first.status, 201);
  assert.deepEqual(first.body.review.snapshot, preview);
  const retry = handleApiRequest({ method: 'POST', pathname: '/api/reviews', body, store });
  assert.equal(retry.status, 200);
  assert.equal(retry.body.replayed, true);
  assert.equal(retry.body.review.id, first.body.review.id);
  assert.equal(handleApiRequest({ method: 'GET', pathname: '/api/reviews/latest', store }).body.review.id, first.body.review.id);
  assert.equal(handleApiRequest({ method: 'GET', pathname: `/api/reviews/requests/${body.idempotencyKey}`, store }).body.review.id, first.body.review.id);
  assert.equal(handleApiRequest({ method: 'GET', pathname: `/api/reviews/${first.body.review.id}`, store }).body.review.id, first.body.review.id);
  store.close();
});

test('review routes distinguish invalid, stale, and conflicting requests', () => {
  const store = new ReviewStore(':memory:');
  const preview = createPreview({ proposedUnitAmountCents: 2500 });
  const body = { proposedUnitAmountCents: 2500, snapshotId: preview.snapshotId, decision: 'approve', rationale: 'Reviewed the impact.', idempotencyKey: '11111111-1111-4111-8111-111111111111' };
  assert.equal(handleApiRequest({ method: 'POST', pathname: '/api/reviews', body: { ...body, rationale: 'no' }, store }).status, 400);
  assert.equal(handleApiRequest({ method: 'POST', pathname: '/api/reviews', body: { ...body, proposedUnitAmountCents: 3000 }, store }).body.error.code, 'STALE_PREVIEW');
  handleApiRequest({ method: 'POST', pathname: '/api/reviews', body, store });
  assert.equal(handleApiRequest({ method: 'POST', pathname: '/api/reviews', body: { ...body, decision: 'reject' }, store }).body.error.code, 'IDEMPOTENCY_CONFLICT');
  assert.equal(handleApiRequest({ method: 'GET', pathname: '/api/reviews', store }).status, 405);
  store.close();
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
