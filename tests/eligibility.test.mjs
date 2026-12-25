import test from 'node:test';
import assert from 'node:assert/strict';
import { scenario } from '../server/scenario.mjs';
import { eligibilityWarnings } from '../server/eligibility.mjs';

const base = scenario.customers[0];
test('supported single-item monthly subscriptions keep their quantity and percent discount', () => {
  assert.deepEqual(eligibilityWarnings(base), []);
  assert.deepEqual(eligibilityWarnings(scenario.customers[1]), []);
  assert.deepEqual(eligibilityWarnings(scenario.customers[2]), []);
});

test('fixed coupon produces a blocking warning with merchant-facing detail', () => {
  assert.deepEqual(eligibilityWarnings(scenario.customers[6]), [{
    code: 'FIXED_AMOUNT_COUPON_UNSUPPORTED', severity: 'blocking',
    message: 'This customer has a fixed $5.00 coupon. This local preview cannot estimate its next invoice; check the coupon separately in Stripe test mode.',
  }]);
});

test('unsupported billing configurations get stable warning codes', () => {
  const cases = [
    [{ status: 'paused' }, 'SUBSCRIPTION_NOT_ACTIVE'],
    [{ trialEndDate: '2025-06-30' }, 'TRIAL_UNSUPPORTED'],
    [{ currency: 'eur' }, 'CURRENCY_UNSUPPORTED'],
    [{ interval: 'year' }, 'INTERVAL_UNSUPPORTED'],
    [{ itemCount: 2 }, 'MULTIPLE_ITEMS_UNSUPPORTED'],
    [{ billingMode: 'metered' }, 'USAGE_BILLING_UNSUPPORTED'],
    [{ quantity: 0 }, 'QUANTITY_UNSUPPORTED'],
    [{ discountPercent: 101 }, 'DISCOUNT_UNSUPPORTED'],
    [{ taxMode: 'automatic' }, 'TAX_UNSUPPORTED'],
  ];
  for (const [change, code] of cases) {
    assert.ok(eligibilityWarnings({ ...base, ...change }).some(warning => warning.code === code), code);
  }
});
