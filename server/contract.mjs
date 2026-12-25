export const MAX_UNIT_AMOUNT_CENTS = 10_000_000;

export class PreviewRequestError extends Error {
  constructor(message) {
    super(message);
    this.name = 'PreviewRequestError';
    this.code = 'INVALID_PROPOSED_PRICE';
  }
}

export function parsePreviewRequest(body) {
  if (body === null || typeof body !== 'object' || Array.isArray(body) ||
      Object.keys(body).length !== 1 || !Object.hasOwn(body, 'proposedUnitAmountCents')) {
    throw new PreviewRequestError('Send only proposedUnitAmountCents in the request body.');
  }
  const cents = body?.proposedUnitAmountCents;
  if (!Number.isSafeInteger(cents) || cents < 1 || cents > MAX_UNIT_AMOUNT_CENTS) {
    throw new PreviewRequestError(`proposedUnitAmountCents must be an integer from 1 to ${MAX_UNIT_AMOUNT_CENTS}.`);
  }
  return cents;
}
