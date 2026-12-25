import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { ReviewStore } from '../server/reviews.mjs';
import { createPreview } from '../server/preview.mjs';
import { scenario } from '../server/scenario.mjs';

test('review snapshot survives reopen and later seed changes', () => {
  const dir = mkdtempSync(join(tmpdir(), 'pricing-review-'));
  const path = join(dir, 'reviews.sqlite');
  const snapshot = createPreview({ proposedUnitAmountCents: 2500 });
  try {
    const store = new ReviewStore(path);
    const saved = store.save({ snapshot, decision: 'approve', rationale: 'Impact is acceptable.', idempotencyKey: 'request-1', requestFingerprint: 'fingerprint-1' }, { now: () => new Date('2025-06-01T12:00:00Z'), newId: () => 'review-1' });
    assert.equal(saved.replayed, false);
    store.close();

    const changedScenario = { ...scenario, customers: [{ ...scenario.customers[0], quantity: 2 }, ...scenario.customers.slice(1)] };
    assert.notEqual(createPreview({ proposedUnitAmountCents: 2500 }, changedScenario).snapshotId, snapshot.snapshotId);
    const reopened = new ReviewStore(path);
    assert.deepEqual(reopened.getLatest().snapshot, snapshot);
    assert.equal(reopened.getLatest().recordedAt, '2025-06-01T12:00:00.000Z');
    assert.equal(reopened.getLatest().decision, 'approve');
    assert.throws(() => reopened.db.exec("UPDATE reviews SET decision = 'reject'"), /immutable/);
    assert.throws(() => reopened.db.exec('DELETE FROM reviews'), /immutable/);
    reopened.close();
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('same retry key returns the original review and rejects a different request', () => {
  const store = new ReviewStore(':memory:');
  const input = { snapshot: createPreview({ proposedUnitAmountCents: 2500 }), decision: 'reject', rationale: 'Needs more review.', idempotencyKey: 'request-2', requestFingerprint: 'fingerprint-2' };
  const first = store.save(input);
  const repeated = store.save(input);
  assert.equal(repeated.replayed, true);
  assert.deepEqual(repeated.review, first.review);
  assert.throws(() => store.save({ ...input, requestFingerprint: 'different' }), { code: 'IDEMPOTENCY_CONFLICT' });
  store.close();
});
