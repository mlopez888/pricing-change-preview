import { createPreview } from './preview.mjs';
import { PreviewRequestError } from './contract.mjs';

const API_VERSION = '2026-12-16.endive';
const ID = /^(sub|cus|si)_[A-Za-z0-9]+$/;

export class VerificationError extends Error {
  constructor(status, code, message) { super(message); this.status = status; this.code = code; }
}

export function testKey(value) {
  if (typeof value !== 'string' || !/^(sk_test_|rkcs_test_)/.test(value) || value.length < 16) {
    throw new VerificationError(503, 'TEST_KEY_REQUIRED', 'Configure a Stripe sandbox secret key on the server. Live keys are never accepted.');
  }
  return value;
}

export function fixtureEntries(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new VerificationError(503, 'FIXTURES_REQUIRED', 'Configure fictional Stripe test subscriptions on the server.');
  for (const [customerId, entry] of Object.entries(value)) {
    if (!customerId || !entry || !ID.test(entry.subscriptionId ?? '') || !ID.test(entry.customerId ?? '') ||
        (entry.couponId != null && !/^[A-Za-z0-9_-]+$/.test(entry.couponId))) {
      throw new VerificationError(503, 'INVALID_FIXTURES', 'Stripe test subscription configuration is invalid.');
    }
  }
  return value;
}

function assertInvoice(invoice, expectedCustomer, expectedSubscription, expectedItem, expectedQuantity, expectedUnitCents, discountId = null) {
  const lines = invoice?.lines;
  const line = lines?.data?.[0];
  const parent = line?.parent?.subscription_item_details;
  if (invoice?.livemode !== false || invoice?.currency !== 'usd' || invoice?.customer !== expectedCustomer ||
      invoice?.automatic_tax?.enabled || invoice?.total_taxes?.length ||
      !lines || lines.has_more || lines.data?.length !== 1 ||
      !Number.isSafeInteger(invoice.total) || invoice.total < 0 ||
      line?.currency !== 'usd' || line?.quantity !== expectedQuantity || !Number.isSafeInteger(line?.amount) ||
      line?.discounts?.length || line?.taxes?.length ||
      line?.parent?.type !== 'subscription_item_details' || parent?.subscription !== expectedSubscription ||
      parent?.subscription_item !== expectedItem || parent?.invoice_item || parent?.proration !== false) {
    throw new VerificationError(422, 'UNCOMPARABLE_INVOICE', 'Stripe returned an invoice with adjustments, tax, discounts, additional lines, or unexpected subscription details.');
  }
  const discounts = invoice.discounts ?? [];
  const totalDiscounts = invoice.total_discount_amounts ?? [];
  const lineDiscounts = line.discount_amounts ?? [];
  if (!discountId) {
    if (discounts.length || totalDiscounts.length || lineDiscounts.length || line.amount !== invoice.total) {
      throw new VerificationError(422, 'UNCOMPARABLE_INVOICE', 'Stripe returned an unexpected discount or adjustment.');
    }
    return { totalCents: invoice.total, grossCents: line.amount, discountCents: 0 };
  }
  const discountCents = totalDiscounts[0]?.amount;
  if (discounts.length !== 1 || discounts[0] !== discountId || totalDiscounts.length !== 1 ||
      totalDiscounts[0].discount !== discountId || lineDiscounts.length !== 1 ||
      lineDiscounts[0].discount !== discountId || lineDiscounts[0].amount !== discountCents ||
      line.amount !== expectedUnitCents * expectedQuantity ||
      !Number.isSafeInteger(discountCents) || discountCents < 0 || discountCents > line.amount ||
      invoice.subtotal !== line.amount || invoice.total !== line.amount - discountCents) {
    throw new VerificationError(422, 'UNCOMPARABLE_INVOICE', 'Stripe returned a discount or invoice total outside the supported single-coupon case.');
  }
  return { totalCents: invoice.total, grossCents: line.amount, discountCents };
}

async function stripeRequest({ key, path, params, fetchImpl }) {
  const url = `https://api.stripe.com/v1/${path}`;
  const response = await fetchImpl(url, {
    method: params ? 'POST' : 'GET',
    headers: {
      Authorization: `Bearer ${key}`,
      'Stripe-Version': API_VERSION,
      ...(params ? { 'Content-Type': 'application/x-www-form-urlencoded' } : {}),
    },
    body: params ? new URLSearchParams(params) : undefined,
    signal: AbortSignal.timeout(12000),
  });
  if (!response.ok) throw new VerificationError(502, 'STRIPE_REQUEST_FAILED', `Stripe test-mode request failed (${response.status}).`);
  return { data: await response.json(), requestId: response.headers.get('request-id') };
}

export async function verifyPreview(body, { key, fixtures, fetchImpl = fetch } = {}) {
  if (!body || typeof body !== 'object' || Array.isArray(body) ||
      Object.keys(body).sort().join(',') !== 'proposedUnitAmountCents,snapshotId') {
    throw new VerificationError(400, 'INVALID_VERIFICATION', 'Send the proposed amount and preview snapshot ID.');
  }
  let preview;
  try { preview = createPreview({ proposedUnitAmountCents: body?.proposedUnitAmountCents }); }
  catch (error) {
    if (error instanceof PreviewRequestError) throw new VerificationError(400, error.code, error.message);
    throw error;
  }
  if (body?.snapshotId !== preview.snapshotId) throw new VerificationError(409, 'STALE_PREVIEW', 'Refresh the local preview before verifying.');
  testKey(key);
  fixtureEntries(fixtures);
  const results = [];
  for (const row of preview.rows) {
    if (row.status !== 'previewed' || (row.input.discountPercent !== 0 && row.customerId !== 'common-ground')) continue;
    const fixture = fixtures[row.customerId];
    if (!fixture) continue;
    try {
      const discounted = row.input.discountPercent !== 0;
      if (discounted !== Boolean(fixture.couponId)) throw new VerificationError(422, 'UNSUPPORTED_DISCOUNT', 'The fictional subscription discount fixture is missing or unexpected.');
      const { data: subscription } = await stripeRequest({ key,
        path: `subscriptions/${fixture.subscriptionId}${discounted ? '?expand[]=discounts' : ''}`, fetchImpl });
      const item = subscription?.items?.data?.[0];
      const price = item?.price;
      if (subscription?.livemode !== false || subscription?.status !== 'active' || subscription?.customer !== fixture.customerId ||
          subscription?.items?.data?.length !== 1 || subscription.items.has_more || item?.discounts?.length ||
          subscription.default_tax_rates?.length || subscription.automatic_tax?.enabled || subscription.pending_update || subscription.pause_collection ||
          !ID.test(item?.id ?? '') || item.quantity !== row.input.quantity || price?.currency !== 'usd' ||
          price?.unit_amount !== preview.currentUnitAmountCents || price?.recurring?.interval !== 'month' ||
          (price?.recurring?.interval_count ?? 1) !== 1 || price?.recurring?.usage_type !== 'licensed' ||
          price?.billing_scheme !== 'per_unit' || typeof price?.product !== 'string') {
        throw new VerificationError(422, 'UNSUPPORTED_SUBSCRIPTION', 'Stripe test subscription differs from the supported fictional case.');
      }
      let discountId = null;
      if (discounted) {
        const discount = subscription.discounts?.[0];
        if (subscription.discounts?.length !== 1 || discount?.object !== 'discount' ||
            discount?.subscription !== fixture.subscriptionId || discount?.source?.type !== 'coupon' ||
            discount?.source?.coupon !== fixture.couponId || !discount?.id ||
            (subscription.discount != null && subscription.discount.id !== discount.id)) {
          throw new VerificationError(422, 'UNSUPPORTED_DISCOUNT', 'Stripe test subscription does not have the expected single subscription coupon.');
        }
        const { data: coupon } = await stripeRequest({ key, path: `coupons/${fixture.couponId}`, fetchImpl });
        if (coupon.livemode !== false || coupon.id !== fixture.couponId || coupon.percent_off !== row.input.discountPercent ||
            coupon.duration !== 'forever' || coupon.amount_off != null || coupon.applies_to != null) {
          throw new VerificationError(422, 'UNSUPPORTED_DISCOUNT', 'Stripe test coupon differs from the fictional percentage discount.');
        }
        discountId = discount.id;
      } else if (subscription.discount || subscription.discounts?.length) {
        throw new VerificationError(422, 'UNSUPPORTED_DISCOUNT', 'Stripe test subscription has an unexpected discount.');
      }
      const base = { subscription: fixture.subscriptionId, customer: fixture.customerId, preview_mode: 'next' };
      const current = await stripeRequest({ key, path: 'invoices/create_preview', params: base, fetchImpl });
      const proposed = await stripeRequest({ key, path: 'invoices/create_preview', params: {
        ...base, 'subscription_details[items][0][id]': item.id,
        'subscription_details[items][0][quantity]': String(item.quantity),
        'subscription_details[items][0][price_data][currency]': 'usd',
        'subscription_details[items][0][price_data][product]': price.product,
        'subscription_details[items][0][price_data][recurring][interval]': 'month',
        'subscription_details[items][0][price_data][unit_amount]': String(preview.proposedUnitAmountCents),
        'subscription_details[proration_behavior]': 'none',
      }, fetchImpl });
      const currentBill = assertInvoice(current.data, fixture.customerId, fixture.subscriptionId, item.id, item.quantity,
        preview.currentUnitAmountCents, discountId);
      const proposedBill = assertInvoice(proposed.data, fixture.customerId, fixture.subscriptionId, item.id, item.quantity,
        preview.proposedUnitAmountCents, discountId);
      const currentCents = currentBill.totalCents;
      const proposedCents = proposedBill.totalCents;
      results.push({ customerId: row.customerId, status: currentCents === row.currentAmountCents && proposedCents === row.proposedAmountCents ? 'match' : 'mismatch',
        checkedField: 'invoice.total', quantity: item.quantity, discountPercent: row.input.discountPercent,
        simulated: { currentAmountCents: row.currentAmountCents, proposedAmountCents: row.proposedAmountCents },
        stripe: { currentAmountCents: currentCents, proposedAmountCents: proposedCents,
          currentGrossCents: currentBill.grossCents, proposedGrossCents: proposedBill.grossCents,
          currentDiscountCents: currentBill.discountCents, proposedDiscountCents: proposedBill.discountCents },
        requestIds: { current: current.requestId, proposed: proposed.requestId } });
    } catch (error) {
      results.push({ customerId: row.customerId, status: 'uncomparable', reason: error instanceof VerificationError ? error.message : 'Stripe test-mode request could not be completed.' });
    }
  }
  return { snapshotId: preview.snapshotId, provenance: { kind: 'stripe_test_mode_comparison', apiVersion: API_VERSION, checkedAt: new Date().toISOString() }, results };
}
