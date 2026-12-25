const warning = (code, message) => ({ code, severity: 'blocking', message });

export function eligibilityWarnings(customer) {
  const warnings = [];
  if (customer.status !== 'active') warnings.push(warning('SUBSCRIPTION_NOT_ACTIVE', 'This subscription is not active. Check its billing configuration separately in Stripe test mode.'));
  if (customer.trialEndDate != null) warnings.push(warning('TRIAL_UNSUPPORTED', 'Trial timing is outside this local preview. Check its billing configuration separately in Stripe test mode.'));
  if (customer.currency !== 'usd') warnings.push(warning('CURRENCY_UNSUPPORTED', 'Only USD subscriptions are estimated in this local demo.'));
  if (customer.interval !== 'month') warnings.push(warning('INTERVAL_UNSUPPORTED', 'Only monthly subscriptions are estimated in this local demo.'));
  if (customer.itemCount !== 1) warnings.push(warning('MULTIPLE_ITEMS_UNSUPPORTED', 'This subscription has multiple items. Check its billing configuration separately in Stripe test mode.'));
  if (customer.billingMode !== 'licensed') warnings.push(warning('USAGE_BILLING_UNSUPPORTED', 'Usage-based billing is outside this local demo.'));
  if (!Number.isSafeInteger(customer.quantity) || customer.quantity < 1 || customer.quantity > 10_000) warnings.push(warning('QUANTITY_UNSUPPORTED', 'The seat quantity is outside the supported range.'));
  if (!Number.isSafeInteger(customer.discountPercent) || customer.discountPercent < 0 || customer.discountPercent > 100) warnings.push(warning('DISCOUNT_UNSUPPORTED', 'This discount cannot be estimated in the local demo.'));
  if (customer.fixedCouponCents != null) warnings.push(warning('FIXED_AMOUNT_COUPON_UNSUPPORTED', `This customer has a fixed ${formatUsd(customer.fixedCouponCents)} coupon. This local preview cannot estimate its next invoice; check the coupon separately in Stripe test mode.`));
  if (customer.taxMode !== 'none') warnings.push(warning('TAX_UNSUPPORTED', 'Taxes are outside this local preview. Check the billing configuration separately in Stripe test mode.'));
  return warnings;
}

function formatUsd(cents) {
  return Number.isSafeInteger(cents) && cents >= 0 ? `$${(cents / 100).toFixed(2)}` : 'amount';
}
