import test from 'node:test';
import assert from 'node:assert/strict';
import { createHttpServer } from '../server/http.mjs';

async function withServer(callback) {
  const server = createHttpServer();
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
