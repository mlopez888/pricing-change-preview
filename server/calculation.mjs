// A deliberately narrow local estimate. Stripe remains the source of truth for invoices.
export function calculateInvoiceCents(unitAmountCents, quantity, discountPercent = 0) {
  if (!Number.isSafeInteger(unitAmountCents) || unitAmountCents < 1 ||
      !Number.isSafeInteger(quantity) || quantity < 1 ||
      !Number.isSafeInteger(discountPercent) || discountPercent < 0 || discountPercent > 100) {
    throw new RangeError('Unsupported calculation inputs.');
  }

  const baseCents = unitAmountCents * quantity;
  const discountedNumerator = baseCents * (100 - discountPercent);
  if (!Number.isSafeInteger(baseCents) || !Number.isSafeInteger(discountedNumerator)) {
    throw new RangeError('Calculated amount exceeds safe integer cents.');
  }
  return Math.round(discountedNumerator / 100);
}
