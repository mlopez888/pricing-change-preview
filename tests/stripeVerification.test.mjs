import test from 'node:test';
import assert from 'node:assert/strict';
import { verifyPreview, testKey, VerificationError } from '../server/stripeVerification.mjs';
import { createPreview } from '../server/preview.mjs';

const fixtures = { northstar: { subscriptionId: 'sub_Fictional1', customerId: 'cus_Fictional1' },
  fieldnotes: { subscriptionId: 'sub_Fictional8', customerId: 'cus_Fictional8' } };
const discountFixtures = { 'common-ground': { subscriptionId: 'sub_FictionalDiscount', customerId: 'cus_FictionalDiscount', couponId: 'coupon_Fictional15' } };

function fakeStripe({ mismatch = false, extraLine = false, unrelatedLine = false } = {}) {
  const calls = [];
  const fetchImpl = async (url, options) => {
    calls.push({ url, options });
    const eight = url.includes('Fictional8') || options.body?.get('subscription') === 'sub_Fictional8';
    const quantity = eight ? 8 : 1;
    let data;
    if (url.includes('/subscriptions/')) data = {
      livemode: false, status: 'active', customer: eight ? 'cus_Fictional8' : 'cus_Fictional1',
      items: { has_more: false, data: [{ id: eight ? 'si_Fictional8' : 'si_Fictional1', quantity,
        price: { currency: 'usd', unit_amount: 2000, recurring: { interval: 'month', usage_type: 'licensed' }, billing_scheme: 'per_unit', product: 'prod_Fictional' } }] },
      default_tax_rates: [], automatic_tax: { enabled: false }, discounts: [],
    };
    else {
      const proposed = Boolean(options.body.get('subscription_details[items][0][price_data][unit_amount]'));
      const total = quantity * (proposed ? 2500 : 2000) + (mismatch && proposed ? 100 : 0);
      const subscriptionId = eight ? 'sub_Fictional8' : 'sub_Fictional1';
      const itemId = eight ? 'si_Fictional8' : 'si_Fictional1';
      data = { livemode: false, currency: 'usd', customer: eight ? 'cus_Fictional8' : 'cus_Fictional1', total,
        automatic_tax: { enabled: false }, total_taxes: [], total_discount_amounts: [], discounts: [],
        lines: { has_more: false, data: [{ quantity, amount: total, currency: 'usd', discounts: [], discount_amounts: [], taxes: [],
          parent: unrelatedLine ? { type: 'invoice_item_details' } : { type: 'subscription_item_details', subscription_item_details: { subscription: subscriptionId, subscription_item: itemId, invoice_item: null, proration: false } } },
          ...(extraLine ? [{ quantity: 1, amount: 100 }] : [])] } };
    }
    return { ok: true, headers: { get: () => 'req_Fictional' }, json: async () => data };
  };
  return { calls, fetchImpl };
}

function fakeDiscountStripe({ unavailable = false, badCoupon = false, extraLine = false, wrongQuantity = false, foreignDiscount = false } = {}) {
  const calls = [];
  const fetchImpl = async (url, options) => {
    calls.push({ url, options });
    if (unavailable) return { ok: false, status: 503 };
    let data;
    if (url.includes('/subscriptions/')) data = {
      livemode: false, status: 'active', customer: 'cus_FictionalDiscount', discounts: [{ id: 'di_Fictional15', object: 'discount',
        subscription: 'sub_FictionalDiscount', source: { type: 'coupon', coupon: 'coupon_Fictional15' } }],
      items: { has_more: false, data: [{ id: 'si_FictionalDiscount', quantity: wrongQuantity ? 4 : 3, discounts: [], price: {
        currency: 'usd', unit_amount: 2000, recurring: { interval: 'month', usage_type: 'licensed' },
        billing_scheme: 'per_unit', product: 'prod_Fictional' } }] },
      default_tax_rates: [], automatic_tax: { enabled: false },
    };
    else if (url.includes('/coupons/')) data = { id: 'coupon_Fictional15', livemode: false, percent_off: badCoupon ? 20 : 15,
      duration: 'forever', amount_off: null, applies_to: null };
    else {
      const unit = Number(options.body.get('subscription_details[items][0][price_data][unit_amount]') ?? 2000);
      const gross = unit * 3;
      const discount = Math.round(gross * 15 / 100);
      data = { livemode: false, currency: 'usd', customer: 'cus_FictionalDiscount', total: gross - discount,
        subtotal: gross, automatic_tax: { enabled: false }, total_taxes: [],
        discounts: [foreignDiscount ? 'di_Other' : 'di_Fictional15'], total_discount_amounts: [{ discount: 'di_Fictional15', amount: discount }],
        lines: { has_more: false, data: [{ quantity: 3, amount: gross, currency: 'usd', discounts: [],
          discount_amounts: [{ discount: 'di_Fictional15', amount: discount }], taxes: [],
          parent: { type: 'subscription_item_details', subscription_item_details: {
            subscription: 'sub_FictionalDiscount', subscription_item: 'si_FictionalDiscount', invoice_item: null, proration: false } } },
          ...(extraLine ? [{ quantity: 1, amount: 100 }] : [])] } };
    }
    return { ok: true, headers: { get: () => 'req_FictionalDiscount' }, json: async () => data };
  };
  return { calls, fetchImpl };
}

test('rejects live keys before any Stripe request', async () => {
  assert.throws(() => testKey('sk_live_123456789012'), error => error instanceof VerificationError && error.code === 'TEST_KEY_REQUIRED');
  assert.throws(() => testKey('rkcs_live_123456789012'), { code: 'TEST_KEY_REQUIRED' });
  assert.equal(testKey('rkcs_test_123456789012'), 'rkcs_test_123456789012');
  const fake = fakeStripe();
  const preview = createPreview({ proposedUnitAmountCents: 2500 });
  await assert.rejects(verifyPreview({ proposedUnitAmountCents: 2500, snapshotId: preview.snapshotId },
    { key: 'sk_live_123456789012', fixtures, fetchImpl: fake.fetchImpl }), { code: 'TEST_KEY_REQUIRED' });
  assert.equal(fake.calls.length, 0);
});

test('matches exact single and eight-seat test previews while preserving quantity', async () => {
  const fake = fakeStripe();
  const preview = createPreview({ proposedUnitAmountCents: 2500 });
  const result = await verifyPreview({ proposedUnitAmountCents: 2500, snapshotId: preview.snapshotId },
    { key: 'sk_test_123456789012', fixtures, fetchImpl: fake.fetchImpl });
  assert.equal(result.results.length, 2);
  assert.deepEqual(result.results.map(row => row.status), ['match', 'match']);
  assert.equal(result.results[1].stripe.proposedAmountCents, 20000);
  const proposed = fake.calls.filter(call => call.options.body?.has('subscription_details[items][0][price_data][unit_amount]'));
  assert.deepEqual(proposed.map(call => call.options.body.get('subscription_details[items][0][quantity]')), ['1', '8']);
  assert.ok(proposed.every(call => call.options.body.get('subscription_details[proration_behavior]') === 'none'));
  assert.ok(fake.calls.every(call => call.url.startsWith('https://api.stripe.com/v1/')));
  assert.equal(preview.provenance.verifiedByStripe, false);
});

test('reports mismatches and uncomparable invoices without blessing simulated amounts', async () => {
  const preview = createPreview({ proposedUnitAmountCents: 2500 });
  const input = { proposedUnitAmountCents: 2500, snapshotId: preview.snapshotId };
  const mismatch = await verifyPreview(input, { key: 'sk_test_123456789012', fixtures, fetchImpl: fakeStripe({ mismatch: true }).fetchImpl });
  assert.equal(mismatch.results[0].status, 'mismatch');
  assert.equal(mismatch.results[0].stripe.proposedAmountCents, 2600);
  const extra = await verifyPreview(input, { key: 'sk_test_123456789012', fixtures, fetchImpl: fakeStripe({ extraLine: true }).fetchImpl });
  assert.equal(extra.results[0].status, 'uncomparable');
  assert.equal(extra.results[0].stripe, undefined);
  const unrelated = await verifyPreview(input, { key: 'sk_test_123456789012', fixtures, fetchImpl: fakeStripe({ unrelatedLine: true }).fetchImpl });
  assert.equal(unrelated.results[0].status, 'uncomparable');
});

test('stale preview and missing configuration fail before Stripe calls', async () => {
  const fake = fakeStripe();
  await assert.rejects(verifyPreview({ proposedUnitAmountCents: 2500, snapshotId: 'old' },
    { key: 'sk_test_123456789012', fixtures, fetchImpl: fake.fetchImpl }), { code: 'STALE_PREVIEW' });
  const preview = createPreview({ proposedUnitAmountCents: 2500 });
  await assert.rejects(verifyPreview({ proposedUnitAmountCents: 2500, snapshotId: preview.snapshotId },
    { key: 'sk_test_123456789012', fetchImpl: fake.fetchImpl }), { code: 'FIXTURES_REQUIRED' });
  assert.equal(fake.calls.length, 0);
});

test('compares one three-seat 15% subscription using invoice total alongside fixed cases', async () => {
  const fake = fakeDiscountStripe();
  const preview = createPreview({ proposedUnitAmountCents: 2501 });
  const result = await verifyPreview({ proposedUnitAmountCents: 2501, snapshotId: preview.snapshotId },
    { key: 'sk_test_123456789012', fixtures: { ...fixtures, ...discountFixtures }, fetchImpl: async (url, options) =>
      url.includes('FictionalDiscount') || url.includes('/coupons/') || options.body?.get('subscription') === 'sub_FictionalDiscount'
        ? fake.fetchImpl(url, options) : fakeStripe().fetchImpl(url, options) });
  assert.equal(result.results.length, 3);
  const row = result.results.find(item => item.customerId === 'common-ground');
  assert.equal(row.status, 'match');
  assert.equal(row.checkedField, 'invoice.total');
  assert.equal(row.quantity, 3);
  assert.equal(row.discountPercent, 15);
  assert.equal(row.stripe.currentGrossCents, 6000);
  assert.equal(row.stripe.currentDiscountCents, 900);
  assert.equal(row.stripe.currentAmountCents, 5100);
  assert.equal(row.stripe.proposedGrossCents, 7503);
  assert.equal(row.stripe.proposedDiscountCents, 1125);
  assert.equal(row.stripe.proposedAmountCents, 6378);
  const proposed = fake.calls.find(call => call.options.body?.has('subscription_details[items][0][price_data][unit_amount]'));
  assert.equal(proposed.options.body.get('subscription_details[items][0][quantity]'), '3');
  assert.equal(proposed.options.body.get('subscription_details[proration_behavior]'), 'none');
  assert.equal(preview.provenance.verifiedByStripe, false);
});

test('reports a discount rounding mismatch rather than treating it as verified', async () => {
  const fake = fakeDiscountStripe();
  const preview = createPreview({ proposedUnitAmountCents: 2510 });
  const result = await verifyPreview({ proposedUnitAmountCents: 2510, snapshotId: preview.snapshotId },
    { key: 'sk_test_123456789012', fixtures: discountFixtures, fetchImpl: fake.fetchImpl });
  const row = result.results[0];
  assert.equal(row.status, 'mismatch');
  assert.equal(row.simulated.proposedAmountCents, 6401);
  assert.equal(row.stripe.proposedGrossCents, 7530);
  assert.equal(row.stripe.proposedDiscountCents, 1130);
  assert.equal(row.stripe.proposedAmountCents, 6400);
});

test('does not claim a Stripe amount for unavailable or unsupported discount responses', async () => {
  const preview = createPreview({ proposedUnitAmountCents: 2500 });
  const input = { proposedUnitAmountCents: 2500, snapshotId: preview.snapshotId };
  for (const variant of [{ unavailable: true }, { badCoupon: true }, { extraLine: true }, { wrongQuantity: true }, { foreignDiscount: true }]) {
    const result = await verifyPreview(input, { key: 'sk_test_123456789012', fixtures: discountFixtures,
      fetchImpl: fakeDiscountStripe(variant).fetchImpl });
    assert.equal(result.results[0].status, 'uncomparable');
    assert.equal(result.results[0].stripe, undefined);
  }
  const absent = await verifyPreview(input, { key: 'sk_test_123456789012', fixtures,
    fetchImpl: fakeStripe().fetchImpl });
  assert.equal(absent.results.some(row => row.customerId === 'common-ground'), false);
});
