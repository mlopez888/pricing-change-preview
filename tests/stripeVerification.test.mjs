import test from 'node:test';
import assert from 'node:assert/strict';
import { verifyPreview, testKey, VerificationError } from '../server/stripeVerification.mjs';
import { createPreview } from '../server/preview.mjs';

const fixtures = { northstar: { subscriptionId: 'sub_Fictional1', customerId: 'cus_Fictional1' },
  fieldnotes: { subscriptionId: 'sub_Fictional8', customerId: 'cus_Fictional8' } };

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
