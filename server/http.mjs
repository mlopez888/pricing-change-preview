import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, resolve, sep } from 'node:path';
import { handleApiRequest } from './api.mjs';
import { verifyPreview } from './stripeVerification.mjs';

const MAX_BODY_BYTES = 16_384;
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml' };

export function createHttpServer({ staticDir = null, store = null, stripe = null } = {}) {
  return createServer(async (request, response) => {
    const pathname = new URL(request.url, 'http://localhost').pathname;
    if (pathname.startsWith('/api/')) {
      try {
        const body = ['/api/previews', '/api/reviews', '/api/stripe-verifications'].includes(pathname) && request.method === 'POST' ? await readJsonBody(request) : undefined;
        const result = pathname === '/api/stripe-verifications'
          ? request.method === 'POST'
            ? { status: 200, body: await verifyPreview(body, stripe ?? {}) }
            : { status: 405, body: { error: { code: 'METHOD_NOT_ALLOWED', message: 'Use POST for this route.' } }, headers: { Allow: 'POST' } }
          : handleApiRequest({ method: request.method, pathname, body, store });
        sendJson(response, result.status, result.body, result.headers);
      } catch (error) {
        const status = error.status ?? 500;
        if (status === 500) console.error('Pricing review API error:', error);
        const unavailable = pathname.startsWith('/api/reviews') ? 'Review storage unavailable.' : 'Preview unavailable.';
        sendJson(response, status, { error: { code: error.code ?? 'INTERNAL_ERROR', message: status === 500 ? unavailable : error.message } });
      }
      return;
    }

    if (!staticDir || request.method !== 'GET') {
      sendJson(response, 404, { error: { code: 'NOT_FOUND', message: 'Route not found.' } });
      return;
    }
    const base = resolve(staticDir);
    const filePath = resolve(base, `.${pathname === '/' ? '/index.html' : pathname}`);
    if (filePath !== base && !filePath.startsWith(base + sep)) {
      sendJson(response, 404, { error: { code: 'NOT_FOUND', message: 'Route not found.' } });
      return;
    }
    try {
      const data = await readFile(filePath);
      response.writeHead(200, { 'Content-Type': MIME[extname(filePath)] ?? 'application/octet-stream' });
      response.end(data);
    } catch {
      sendJson(response, 404, { error: { code: 'NOT_FOUND', message: 'Route not found.' } });
    }
  });
}

async function readJsonBody(request) {
  if (!request.headers['content-type']?.startsWith('application/json')) throw httpError(415, 'UNSUPPORTED_MEDIA_TYPE', 'Send application/json.');
  let text = '';
  for await (const chunk of request) {
    text += chunk;
    if (Buffer.byteLength(text) > MAX_BODY_BYTES) throw httpError(413, 'REQUEST_TOO_LARGE', 'Request body is too large.');
  }
  try { return JSON.parse(text); }
  catch { throw httpError(400, 'INVALID_JSON', 'Request body must be valid JSON.'); }
}

function httpError(status, code, message) { return Object.assign(new Error(message), { status, code }); }
function sendJson(response, status, body, headers = {}) {
  response.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...headers });
  response.end(JSON.stringify(body));
}
