import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import { testKey } from '../server/stripeVerification.mjs';

// Explicit setup only. The application never creates or updates Stripe resources.
const key = testKey(process.env.STRIPE_SECRET_KEY);
const path = process.env.STRIPE_FIXTURES_PATH ?? '.data/stripe-fixtures.json';
const runPath = '.data/stripe-setup-run.json';
try { await readFile(path); throw new Error(`${path} already exists. Remove it explicitly before creating another sandbox cohort.`); }
catch (error) { if (error.code !== 'ENOENT') throw error; }
await mkdir('.data', { recursive: true });
let run;
try { run = JSON.parse(await readFile(runPath, 'utf8')); }
catch (error) {
  if (error.code !== 'ENOENT') throw error;
  run = { id: randomUUID() };
  await writeFile(runPath, JSON.stringify(run));
}

async function create(resource, fields, suffix) {
  const response = await fetch(`https://api.stripe.com/v1/${resource}`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${key}`, 'Stripe-Version': '2026-12-16.endive',
      'Content-Type': 'application/x-www-form-urlencoded', 'Idempotency-Key': `pricing-review-${run.id}-${suffix}` },
    body: new URLSearchParams(fields), signal: AbortSignal.timeout(12000),
  });
  const body = await response.json();
  if (!response.ok || body.livemode !== false || !body.id) {
    const detail = [body.error?.code, body.error?.param, body.error?.message]
      .filter(value => typeof value === 'string')
      .map(value => value.replace(/[A-Za-z0-9_]{16,}/g, '[redacted]').slice(0, 160))
      .join(', ');
    throw new Error(`Stripe sandbox ${resource} setup failed (${response.status}${detail ? `; ${detail}` : ''}).`);
  }
  return body;
}

const product = await create('products', { name: 'Pricing Review Fictional Studio', 'metadata[project]': 'pricing-change-preview' }, 'product');
const price = await create('prices', { product: product.id, currency: 'usd', unit_amount: '2000', 'recurring[interval]': 'month' }, 'price');
const cases = [
  ['northstar', 'Northstar Studio', 1],
  ['fieldnotes', 'Fieldnotes', 8],
  ['morrow', 'Morrow Health', 2],
  ['sunday', 'Sunday Supply', 1],
];
const fixtures = {};
for (const [id, name, quantity] of cases) {
  const customer = await create('customers', { name: `${name} (fictional demo)`, 'metadata[project]': 'pricing-change-preview' }, `${id}-customer`);
  await create(`customers/${customer.id}`, { email: `billing+${id}@example.com` }, `${id}-customer-email`);
  const subscription = await create('subscriptions', { customer: customer.id, 'items[0][price]': price.id,
    'items[0][quantity]': String(quantity), collection_method: 'send_invoice', days_until_due: '30',
    'metadata[project]': 'pricing-change-preview' }, `${id}-subscription-v2`);
  if (subscription.status !== 'active') throw new Error(`Fictional ${id} subscription is not active; inspect the sandbox before retrying.`);
  fixtures[id] = { customerId: customer.id, subscriptionId: subscription.id };
}
await writeFile(path, JSON.stringify(fixtures, null, 2) + '\n', { flag: 'wx', mode: 0o600 });
console.log(`Created ${cases.length} fictional active subscriptions in Stripe sandbox. Fixture IDs saved to ${path}.`);
