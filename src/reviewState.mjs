export function reviewAppliesToPreview(review, preview) {
  return Boolean(review && preview && review.snapshotId === preview.snapshotId &&
    review.proposedUnitAmountCents === preview.proposedUnitAmountCents);
}

export function reviewDraftKey({ proposedUnitAmountCents, snapshotId, decision, rationale }) {
  return JSON.stringify({ proposedUnitAmountCents, snapshotId, decision, rationale: rationale.trim() });
}

export function isDuplicateDraft(review, draft) {
  return Boolean(review && draft && typeof review.rationale === 'string' && typeof draft.rationale === 'string' &&
    reviewDraftKey(review) === reviewDraftKey(draft));
}
