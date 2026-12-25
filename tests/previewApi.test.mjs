import test from 'node:test';
import assert from 'node:assert/strict';
import { fetchPreview } from '../src/previewApi.mjs';

test('client sends only the proposed unit price in cents', async () => {
  let request;
  const result = await fetchPreview(2500, { fetchImpl: async (url, options) => {
    request = { url, options };
    return { ok: true, json: async () => ({ totals: { deltaCents: 9400 } }) };
  } });
  assert.equal(request.url, '/api/previews');
  assert.equal(request.options.method, 'POST');
  assert.deepEqual(JSON.parse(request.options.body), { proposedUnitAmountCents: 2500 });
  assert.equal(result.totals.deltaCents, 9400);
});

test('client surfaces API validation errors', async () => {
  await assert.rejects(fetchPreview(0, { fetchImpl: async () => ({ ok: false, json: async () => ({ error: { message: 'Invalid price.' } }) }) }), /Invalid price/);
});

test('client discards a response superseded before JSON parsing finishes', async () => {
  const controller = new AbortController();
  let finishJson;
  const request = fetchPreview(2500, { signal: controller.signal, fetchImpl: async () => ({
    ok: true, json: () => new Promise(resolve => { finishJson = resolve; }),
  }) });
  await Promise.resolve();
  controller.abort();
  finishJson({ totals: { deltaCents: 9400 } });
  await assert.rejects(request, { name: 'AbortError' });
});
