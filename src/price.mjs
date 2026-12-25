export function centsFromPrice(text) {
  if (!/^(?:0|[1-9]\d{0,5})(?:\.\d{1,2})?$/.test(text)) return null;
  const [dollars, fraction = ''] = text.split('.');
  const cents = Number(dollars) * 100 + Number(fraction.padEnd(2, '0'));
  return cents >= 1 && cents <= 10_000_000 ? cents : null;
}
