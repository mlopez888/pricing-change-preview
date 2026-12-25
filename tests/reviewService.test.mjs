import test from 'node:test';
import assert from 'node:assert/strict';
import { ReviewStore } from '../server/reviews.mjs';
import { saveReview } from '../server/reviewService.mjs';
import { createPreview } from '../server/preview.mjs';
import { scenario } from '../server/scenario.mjs';

const key = '11111111-1111-4111-8111-111111111111';
const preview = createPreview({ proposedUnitAmountCents: 2500 });
const body = { proposedUnitAmountCents: 2500, snapshotId: preview.snapshotId, decision: 'approve', rationale: 'Impact is acceptable.', idempotencyKey: key };

test('server stores its own exact preview and rejects a stale client snapshot', () => {
  const store = new ReviewStore(':memory:');
  const changedScenario = { ...scenario, customers: [{ ...scenario.customers[0], quantity: 2 }, ...scenario.customers.slice(1)] };
  assert.throws(() => saveReview(body, { store, scenario: changedScenario }), { code: 'STALE_PREVIEW' });
  assert.equal(store.getLatest(), null);
  const saved = saveReview(body, { store });
  assert.deepEqual(saved.review.snapshot, preview);
  store.close();
});

test('retry after a committed save returns the original decision even if seeds changed', () => {
  const store = new ReviewStore(':memory:');
  const first = saveReview(body, { store });
  const changedScenario = { ...scenario, customers: [{ ...scenario.customers[0], quantity: 2 }, ...scenario.customers.slice(1)] };
  const retry = saveReview(body, { store, scenario: changedScenario });
  assert.equal(retry.replayed, true);
  assert.deepEqual(retry.review, first.review);
  assert.throws(() => saveReview({ ...body, decision: 'reject' }, { store }), { code: 'IDEMPOTENCY_CONFLICT' });
  store.close();
});

test('invalid rationale, decision, and idempotency key do not save', () => {
  const store = new ReviewStore(':memory:');
  for (const changed of [{ rationale: 'short' }, { decision: 'maybe' }, { idempotencyKey: 'bad' }]) {
    assert.throws(() => saveReview({ ...body, ...changed }, { store }), { code: 'INVALID_REVIEW' });
  }
  assert.equal(store.getLatest(), null);
  store.close();
});
