import { readFileSync } from 'node:fs';

// The fixture file is local and ignored by Git. Missing configuration leaves the demo usable.
export function stripeConfig() {
  let fixtures = null;
  try { fixtures = JSON.parse(readFileSync(process.env.STRIPE_FIXTURES_PATH ?? '.data/stripe-fixtures.json', 'utf8')); }
  catch { /* The verification route reports that configuration is required. */ }
  return { key: process.env.STRIPE_SECRET_KEY, fixtures };
}
