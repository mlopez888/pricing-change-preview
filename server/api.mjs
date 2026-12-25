import { createPreview } from './preview.mjs';
import { PreviewRequestError } from './contract.mjs';

export function handleApiRequest({ method, pathname, body }) {
  if (pathname !== '/api/previews') return { status: 404, body: { error: { code: 'NOT_FOUND', message: 'Route not found.' } } };
  if (method !== 'POST') return { status: 405, headers: { Allow: 'POST' }, body: { error: { code: 'METHOD_NOT_ALLOWED', message: 'Use POST for previews.' } } };
  try {
    return { status: 200, body: createPreview(body) };
  } catch (error) {
    if (error instanceof PreviewRequestError) return { status: 400, body: { error: { code: error.code, message: error.message } } };
    throw error;
  }
}
