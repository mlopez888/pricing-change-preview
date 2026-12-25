import { scenario as seededScenario } from './scenario.mjs';
import { createPreview } from './preview.mjs';
import { snapshotIdFor } from './snapshot.mjs';
import { parseReviewRequest } from './reviewContract.mjs';
import { ReviewConflictError } from './reviews.mjs';

export class StalePreviewError extends Error {
  constructor() { super('This preview changed. Refresh it before recording a decision.'); this.code = 'STALE_PREVIEW'; this.status = 409; }
}

export function saveReview(body, { store, scenario = seededScenario, now, newId }) {
  const request = parseReviewRequest(body);
  const requestFingerprint = snapshotIdFor(request);
  const prior = store.getByIdempotencyKey(request.idempotencyKey);
  if (prior) {
    if (prior.requestFingerprint !== requestFingerprint) throw new ReviewConflictError('This retry key was already used for a different review.');
    return { review: prior.review, replayed: true };
  }

  const snapshot = createPreview({ proposedUnitAmountCents: request.proposedUnitAmountCents }, scenario);
  if (snapshot.snapshotId !== request.snapshotId) throw new StalePreviewError();
  return store.save({ snapshot, decision: request.decision, rationale: request.rationale,
    idempotencyKey: request.idempotencyKey, requestFingerprint }, { now, newId });
}
