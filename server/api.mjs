import { createPreview } from './preview.mjs';
import { PreviewRequestError } from './contract.mjs';
import { ReviewRequestError } from './reviewContract.mjs';
import { saveReview, StalePreviewError } from './reviewService.mjs';
import { ReviewConflictError } from './reviews.mjs';

export function handleApiRequest({ method, pathname, body, store }) {
  const reviewId = /^\/api\/reviews\/([0-9a-f-]{36})$/i.exec(pathname)?.[1];
  const requestKey = /^\/api\/reviews\/requests\/([0-9a-f-]{36})$/i.exec(pathname)?.[1];
  if (!['/api/previews', '/api/reviews', '/api/reviews/latest'].includes(pathname) && !reviewId && !requestKey) return failure(404, 'NOT_FOUND', 'Route not found.');
  const allowed = pathname === '/api/previews' || pathname === '/api/reviews' ? 'POST' : 'GET';
  if (method !== allowed) return { ...failure(405, 'METHOD_NOT_ALLOWED', `Use ${allowed} for this route.`), headers: { Allow: allowed } };
  if (pathname.startsWith('/api/reviews') && !store) return failure(503, 'REVIEW_UNAVAILABLE', 'Review storage unavailable.');
  try {
    if (pathname === '/api/previews') return { status: 200, body: createPreview(body) };
    if (pathname === '/api/reviews/latest') return { status: 200, body: { review: store.getLatest() } };
    if (requestKey) return { status: 200, body: { review: store.getByIdempotencyKey(requestKey)?.review ?? null } };
    if (reviewId) {
      const review = store.getById(reviewId);
      return review ? { status: 200, body: { review } } : failure(404, 'NOT_FOUND', 'Review not found.');
    }
    const result = saveReview(body, { store });
    return { status: result.replayed ? 200 : 201, body: result };
  } catch (error) {
    if (error instanceof PreviewRequestError) return { status: 400, body: { error: { code: error.code, message: error.message } } };
    if (error instanceof ReviewRequestError || error instanceof StalePreviewError || error instanceof ReviewConflictError) {
      return failure(error.status ?? 409, error.code, error.message);
    }
    throw error;
  }
}

function failure(status, code, message) { return { status, body: { error: { code, message } } }; }
