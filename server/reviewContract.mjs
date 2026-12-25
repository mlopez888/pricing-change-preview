import { parsePreviewRequest } from './contract.mjs';

export class ReviewRequestError extends Error {
  constructor(message) { super(message); this.code = 'INVALID_REVIEW'; this.status = 400; }
}

export function parseReviewRequest(body) {
  const expected = ['decision', 'idempotencyKey', 'proposedUnitAmountCents', 'rationale', 'snapshotId'];
  if (!body || typeof body !== 'object' || Array.isArray(body) ||
      Object.keys(body).sort().join(',') !== expected.sort().join(',')) {
    throw new ReviewRequestError('Send a decision, rationale, proposal, snapshot ID, and idempotency key.');
  }
  let proposedUnitAmountCents;
  try { proposedUnitAmountCents = parsePreviewRequest({ proposedUnitAmountCents: body.proposedUnitAmountCents }); }
  catch { throw new ReviewRequestError('Proposed price must be valid integer cents.'); }
  if (!['approve', 'reject'].includes(body.decision)) throw new ReviewRequestError('Decision must be approve or reject.');
  if (typeof body.rationale !== 'string' || body.rationale.trim().length < 8 || body.rationale.trim().length > 300) {
    throw new ReviewRequestError('Rationale must be 8 to 300 characters.');
  }
  if (typeof body.snapshotId !== 'string' || !/^sha256:[0-9a-f]{64}$/.test(body.snapshotId)) throw new ReviewRequestError('Snapshot ID is invalid.');
  if (typeof body.idempotencyKey !== 'string' || !/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(body.idempotencyKey)) {
    throw new ReviewRequestError('Idempotency key must be a UUID v4.');
  }
  return { proposedUnitAmountCents, snapshotId: body.snapshotId, decision: body.decision, rationale: body.rationale.trim(), idempotencyKey: body.idempotencyKey };
}
