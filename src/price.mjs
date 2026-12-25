export function centsFromPrice(text) {
  if (!/^(?:0|[1-9]\d{0,5})(?:\.\d{1,2})?$/.test(text)) return null;
  const [dollars, fraction = ''] = text.split('.');
  const cents = Number(dollars) * 100 + Number(fraction.padEnd(2, '0'));
  return cents >= 1 && cents <= 10_000_000 ? cents : null;
}

export function percentChangeLabel(currentCents, proposedCents) {
  const difference = proposedCents - currentCents;
  if (difference === 0) return '0%';
  const rounded = Math.round(Math.abs(difference / currentCents * 100) * 100) / 100;
  const magnitude = rounded === 0 ? '<0.01' : new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 }).format(rounded);
  return `${difference > 0 ? '+' : '−'}${magnitude}%`;
}
