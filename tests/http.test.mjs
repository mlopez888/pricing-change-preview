import test from 'node:test';
import assert from 'node:assert/strict';
import { createHttpServer } from '../server/http.mjs';
import { ReviewStore } from '../server/reviews.mjs';
import { createPreview } from '../server/preview.mjs';

async function withServer(callback, store = null, stripe = null) {
  const server = createHttpServer({ store, stripe });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  try { await callback(`http://127.0.0.1:${server.address().port}`); }
  finally { await new Promise(resolve => server.close(resolve)); }
}

test('HTTP preview returns JSON and keeps unsupported rows unestimated', async () => withServer(async base => {
  const response = await fetch(`${base}/api/previews`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ proposedUnitAmountCents: 2500 }) });
  assert.equal(response.status, 200);
  const preview = await response.json();
  assert.equal(preview.totals.deltaCents, 9400);
  assert.equal(preview.rows.at(-1).proposedAmountCents, null);
}));

test('HTTP review save can be retried after an uncertain response', async () => {
  const store = new ReviewStore(':memory:');
  try {
    await withServer(async base => {
      const preview = createPreview({ proposedUnitAmountCents: 2500 });
      const body = { proposedUnitAmountCents: 2500, snapshotId: preview.snapshotId, decision: 'reject', rationale: 'Need more analysis.', idempotencyKey: '11111111-1111-4111-8111-111111111111' };
      const request = () => fetch(`${base}/api/reviews`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
      const first = await request();
      assert.equal(first.status, 201);
      const firstId = (await first.json()).review.id;
      const retry = await request();
      assert.equal(retry.status, 200);
      assert.equal((await retry.json()).review.id, firstId);
      const latest = await fetch(`${base}/api/reviews/latest`);
      assert.equal((await latest.json()).review.id, firstId);
    }, store);
  } finally { store.close(); }
});

test('Stripe route rejects live keys and malformed methods over HTTP', async () => {
  const preview = createPreview({ proposedUnitAmountCents: 2500 });
  await withServer(async base => {
    const route = `${base}/api/stripe-verifications`;
    const wrongMethod = await fetch(route);
    assert.equal(wrongMethod.status, 405);
    assert.equal(wrongMethod.headers.get('allow'), 'POST');
    const response = await fetch(route, { method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ proposedUnitAmountCents: 2500, snapshotId: preview.snapshotId }) });
    assert.equal(response.status, 503);
    assert.equal((await response.json()).error.code, 'TEST_KEY_REQUIRED');
  }, null, { key: 'sk_live_123456789012', fixtures: {} });
});

test('failed review storage returns an error instead of reporting a saved decision', async () => {
  const store = { getByIdempotencyKey: () => null, save: () => { throw new Error('write failed'); } };
  await withServer(async base => {
    const preview = createPreview({ proposedUnitAmountCents: 2500 });
    const response = await fetch(`${base}/api/reviews`, { method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ proposedUnitAmountCents: 2500, snapshotId: preview.snapshotId, decision: 'approve',
        rationale: 'Reviewed the impact.', idempotencyKey: '11111111-1111-4111-8111-111111111111' }) });
    assert.equal(response.status, 500);
    assert.deepEqual(await response.json(), { error: { code: 'INTERNAL_ERROR', message: 'Review storage unavailable.' } });
  }, store);
});

test('HTTP layer reports malformed JSON, media type, size, and missing route', async () => withServer(async base => {
  const url = `${base}/api/previews`;
  const cases = [
    [{ method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{' }, 400, 'INVALID_JSON'],
    [{ method: 'POST', body: '{}' }, 415, 'UNSUPPORTED_MEDIA_TYPE'],
    [{ method: 'POST', headers: { 'Content-Type': 'application/json' }, body: ' '.repeat(17_000) }, 413, 'REQUEST_TOO_LARGE'],
  ];
  for (const [options, status, code] of cases) {
    const response = await fetch(url, options);
    assert.equal(response.status, status);
    assert.equal((await response.json()).error.code, code);
  }
  assert.equal((await fetch(`${base}/api/missing`)).status, 404);
  const wrongMethod = await fetch(url);
  assert.equal(wrongMethod.status, 405);
  assert.equal(wrongMethod.headers.get('allow'), 'POST');
}));
