import test from 'node:test';
import assert from 'node:assert/strict';
import { fetchLatestReview, fetchReviewByRequestKey, recordReview } from '../src/reviewApi.mjs';
import { isDuplicateDraft, reviewAppliesToPreview, reviewDraftKey } from '../src/reviewState.mjs';
import { createPreview } from '../server/preview.mjs';
import { scenario } from '../server/scenario.mjs';

test('saved decision applies only to the exact current snapshot', () => {
  const original = createPreview({ proposedUnitAmountCents: 2500 });
  const review = { snapshotId: original.snapshotId, proposedUnitAmountCents: 2500 };
  assert.equal(reviewAppliesToPreview(review, original), true);
  assert.equal(reviewAppliesToPreview(review, createPreview({ proposedUnitAmountCents: 3000 })), false);
  const changedSeed = { ...scenario, customers: [{ ...scenario.customers[0], quantity: 2 }, ...scenario.customers.slice(1)] };
  assert.equal(reviewAppliesToPreview(review, createPreview({ proposedUnitAmountCents: 2500 }, changedSeed)), false);
});

test('draft identity changes with decision or rationale but ignores surrounding spaces', () => {
  const draft = { proposedUnitAmountCents: 2500, snapshotId: 'abc', decision: 'approve', rationale: 'Looks good.' };
  assert.equal(reviewDraftKey({ ...draft, rationale: ' Looks good. ' }), reviewDraftKey(draft));
  assert.notEqual(reviewDraftKey({ ...draft, decision: 'reject' }), reviewDraftKey(draft));
  assert.equal(isDuplicateDraft(draft, { ...draft, rationale: ' Looks good. ' }), true);
  assert.equal(isDuplicateDraft(draft, { ...draft, rationale: 'Needs another look.' }), false);
  assert.equal(isDuplicateDraft(draft, { ...draft, proposedUnitAmountCents: 3000 }), false);
  assert.equal(isDuplicateDraft(draft, { ...draft, snapshotId: 'different' }), false);
  assert.equal(isDuplicateDraft(draft, { ...draft, decision: 'reject' }), false);
  assert.equal(isDuplicateDraft(draft, { ...draft, rationale: null }), false);
});

test('review client sends a save and retrieves latest or request-key result', async () => {
  const calls = [];
  const fetchImpl = async (url, options) => { calls.push({ url, options }); return { ok: true, json: async () => ({ review: { id: 'saved' }, replayed: false }) }; };
  assert.equal((await fetchLatestReview(fetchImpl)).id, 'saved');
  assert.equal((await fetchReviewByRequestKey('key', fetchImpl)).id, 'saved');
  await recordReview({ decision: 'approve' }, { fetchImpl });
  assert.equal(calls[2].url, '/api/reviews');
  assert.equal(calls[2].options.method, 'POST');
  assert.deepEqual(JSON.parse(calls[2].options.body), { decision: 'approve' });
});

test('review client exposes server failure codes for honest retry UI', async () => {
  await assert.rejects(recordReview({}, { fetchImpl: async () => ({ ok: false, status: 409, json: async () => ({ error: { code: 'STALE_PREVIEW', message: 'Refresh preview.' } }) }) }), { code: 'STALE_PREVIEW', status: 409 });
});
