import { readFile, writeFile, rename } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import { testKey } from '../server/stripeVerification.mjs';

// Run after create-stripe-fixtures.mjs. Adds one fictional case without replacing the four existing cases.
const key = testKey(process.env.STRIPE_SECRET_KEY);
const path = process.env.STRIPE_FIXTURES_PATH ?? '.data/stripe-fixtures.json';
const fixtures = JSON.parse(await readFile(path, 'utf8'));
if (fixtures['common-ground']) throw new Error('The Common Ground fixture already exists.');
const source = fixtures.northstar;
if (!source?.subscriptionId) throw new Error('Create the original fictional fixtures first.');

const runPath = '.data/stripe-discount-run.json';
let run;
try { run = JSON.parse(await readFile(runPath, 'utf8')); }
catch (error) {
  if (error.code !== 'ENOENT') throw error;
  run = { id: randomUUID() };
  await writeFile(runPath, JSON.stringify(run), { flag: 'wx', mode: 0o600 });
}

async function request(resource, fields, suffix) {
  const response = await fetch(`https://api.stripe.com/v1/${resource}`, {
    method: fields ? 'POST' : 'GET',
    headers: { Authorization: `Bearer ${key}`, 'Stripe-Version': '2026-12-16.endive',
      ...(fields ? { 'Content-Type': 'application/x-www-form-urlencoded', 'Idempotency-Key': `pricing-review-${run.id}-${suffix}` } : {}) },
    body: fields ? new URLSearchParams(fields) : undefined, signal: AbortSignal.timeout(12000),
  });
  const body = await response.json();
  if (!response.ok || body.livemode !== false || !body.id) throw new Error(`Stripe sandbox ${resource} setup failed (${response.status}).`);
  return body;
}

const existing = await request(`subscriptions/${source.subscriptionId}`);
const item = existing.items?.data?.[0];
if (existing.status !== 'active' || existing.items?.data?.length !== 1 ||
    item?.price?.currency !== 'usd' || item.price.unit_amount !== 2000 || item.price.recurring?.interval !== 'month') {
  throw new Error('The existing fictional monthly USD price is unavailable.');
}

const coupon = await request('coupons', { duration: 'forever', percent_off: '15', name: 'Fictional 15% subscription discount',
  'metadata[project]': 'pricing-change-preview' }, 'common-ground-coupon');
const customer = await request('customers', { name: 'Common Ground (fictional demo)', email: 'billing+common-ground@example.com',
  'metadata[project]': 'pricing-change-preview' }, 'common-ground-customer');
const subscription = await request('subscriptions', { customer: customer.id, 'items[0][price]': item.price.id,
  'items[0][quantity]': '3', 'discounts[0][coupon]': coupon.id, collection_method: 'send_invoice', days_until_due: '30',
  'metadata[project]': 'pricing-change-preview' }, 'common-ground-subscription');
if (subscription.status !== 'active') throw new Error('The fictional discounted subscription is not active.');

fixtures['common-ground'] = { customerId: customer.id, subscriptionId: subscription.id, couponId: coupon.id };
const tempPath = `${path}.${run.id}.tmp`;
await writeFile(tempPath, JSON.stringify(fixtures, null, 2) + '\n', { flag: 'wx', mode: 0o600 });
await rename(tempPath, path);
console.log('Added one fictional three-seat subscription with a 15% forever coupon. Existing fixtures preserved.');
