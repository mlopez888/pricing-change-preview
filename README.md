# Pricing Change Preview

A fictional SaaS merchant workspace for reviewing the **next-invoice impact** of a proposed monthly, per-seat subscription price change. This is a public portfolio demo. It does not schedule or apply billing changes and is not affiliated with Stripe.

## Run the seeded demo

Requires Node.js 22 or newer and npm. No Stripe account or credentials are needed.

```sh
npm ci
npm run dev
```

Open the local URL printed by Vite. `npm run dev` starts both the UI and the local API. For a built demo, run `npm run build` and `npm run preview`. Run `npm test` for the calculation, eligibility, persistence, retry, API, and failure checks. Node 22's built-in SQLite module prints an experimental-feature warning.

The demo uses seven fictional subscriptions. The backend estimates six supported cases with integer cents and preserves their seat quantities. A seventh has a fixed coupon: its proposed amount is unavailable and it is excluded from cohort totals. Percentage discounts apply to the full line and round once to the nearest cent. All estimates are **simulated** and have not been verified by Stripe.

The preview API accepts only a proposed price in cents. Reviewers can save Approve or Reject with a rationale against the exact server-generated preview. SQLite stores the full immutable snapshot at `.data/reviews.sqlite` (override with `REVIEW_DB_PATH`); that directory is ignored by Git. Reloading shows the latest saved decision, and editing the proposal marks it as an earlier decision. An approval records a review only; it never updates a subscription or calls Stripe. See [the API contract](docs/preview-api.md) and [engineering journal](docs/engineering-journal.md) for the contract, decisions, and limitations.

## Optional Stripe sandbox comparison

The public demo works without Stripe. To compare four **separate**, fictional, discount-free subscriptions with Stripe’s test-mode next-invoice preview, create a sandbox and put `STRIPE_SECRET_KEY=sk_test_...` in an ignored `.env.local` file. The CLI's anonymous claimable sandbox also works with its temporary `rkcs_test_` key, which expires after seven days unless claimed. Never use a live key or real customers. Then run:

```sh
node --env-file=.env.local scripts/create-stripe-fixtures.mjs
node --env-file=.env.local server/start.mjs
```

Build first with `npm run build`, then open the printed URL and select **Compare eligible cases**. The setup command creates one test product and price and four fictional customers and subscriptions; it saves their IDs in ignored `.data/stripe-fixtures.json`. The app’s verification route only retrieves subscriptions and previews invoices. It does not apply a price change. Run fixture setup only once per sandbox cohort; it refuses to overwrite the saved fixture file. The script stores a setup run ID under `.data/` so a failed setup can retry with Stripe idempotency keys. Keep the private key on the server, and do not check `.env.local` or `.data/` into Git.

The comparison is deliberately narrower than the simulated cohort: one USD monthly licensed item, fixed quantity, no discounts, tax, pending changes, or extra invoice lines. Stripe’s previewed invoice `total` is compared to the simulated current and proposed amounts separately. Mismatches and uncomparable invoices are shown explicitly, with Stripe request IDs. A comparison does not change a saved review snapshot or mark the full simulated cohort as verified. The frozen June 2025 scenario dates are illustrative; Stripe sandbox previews use the sandbox subscription’s actual next invoice at the time of the check.

See [the recorded sandbox comparison](docs/stripe-sandbox-verification.md) for one actual test run and its limits.

This is a local, single-workspace portfolio demo with fictional customers. It has no authentication or tenant isolation, so do not deploy it as a shared service or enter real customer information.

The seeded scenario is frozen **as of June 1, 2025**. Its fictional next-invoice dates fall later that month. They are scenario dates, not claims about today's upcoming invoices.
