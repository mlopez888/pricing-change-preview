export const scenario = Object.freeze({
  id: 'solstice-studio-june-2025',
  asOfDate: '2025-06-01',
  operation: 'next_invoice_price_review',
  currency: 'usd',
  currentUnitAmountCents: 2000,
  customers: Object.freeze([
    { id: 'northstar', name: 'Northstar Studio', email: 'billing@northstar.studio', initials: 'NS', color: 'lavender', nextInvoiceDate: '2025-06-18', quantity: 1, discountPercent: 0 },
    { id: 'fieldnotes', name: 'Fieldnotes', email: 'ops@fieldnotes.co', initials: 'F', color: 'peach', nextInvoiceDate: '2025-06-19', quantity: 8, discountPercent: 0 },
    { id: 'common-ground', name: 'Common Ground', email: 'team@commonground.io', initials: 'CG', color: 'mint', nextInvoiceDate: '2025-06-21', quantity: 3, discountPercent: 15 },
    { id: 'morrow', name: 'Morrow Health', email: 'accounts@morrow.health', initials: 'MH', color: 'blue', nextInvoiceDate: '2025-06-23', quantity: 2, discountPercent: 0 },
    { id: 'sunday', name: 'Sunday Supply', email: 'hello@sundaysupply.co', initials: 'SS', color: 'yellow', nextInvoiceDate: '2025-06-25', quantity: 1, discountPercent: 0 },
    { id: 'kindred', name: 'Kindred Works', email: 'finance@kindred.works', initials: 'KW', color: 'pink', nextInvoiceDate: '2025-06-27', quantity: 5, discountPercent: 15 },
    { id: 'beacon', name: 'Beacon Press', email: 'billing@beaconpress.example', initials: 'BP', color: 'lavender', nextInvoiceDate: '2025-06-28', quantity: 1, discountPercent: 0, fixedCouponCents: 500, referenceCurrentInvoiceCents: 1500 },
  ].map(customer => Object.freeze({
    status: 'active', currency: 'usd', interval: 'month', itemCount: 1,
    billingMode: 'licensed', taxMode: 'none', ...customer,
  }))),
});
