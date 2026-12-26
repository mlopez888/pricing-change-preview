# Pricing Change Preview

A fictional SaaS merchant workspace for reviewing the **next-invoice impact** of a proposed monthly, per-seat subscription price change. This is a public portfolio demo. It does not schedule or apply billing changes and is not affiliated with Stripe.

**Try it:** No hosted site is available yet. [Run the credential-free demo locally](#run-the-seeded-demo), or [read the 60-second walkthrough](docs/demo/60-second-walkthrough.md).

## 60-second walkthrough

[Follow the 60-second fictional merchant walkthrough](docs/demo/60-second-walkthrough.md).

The credential-free cohort preview simulates six supported next invoices for a $20 to $25 per-seat proposal, including an eight-seat subscription. It excludes a seventh subscription with a fixed coupon that the local model cannot estimate. A reviewer can save a decision with an immutable copy of the proposal, inputs, outputs, warnings, and provenance; changing the proposal labels that decision as earlier, not approval of the new price.

A separate Stripe sandbox comparison checks five fictional subscriptions, including one three-seat subscription with a 15% coupon. These checks compare Stripe's next-invoice `total` to each local estimate; they do not verify the seeded cohort or alter saved decisions. On a December 26, 2026 UTC recheck, all five configured cases matched at $25.00. At $25.10, the coupon case showed **simulated $64.01 versus Stripe $64.00** while the other four matched. The exact cause of that one-cent difference is still unknown, so the UI shows both amounts as a mismatch rather than calling the estimate verified. The walkthrough uses an isolated local review database; no key, sandbox IDs, or review database are included in the repository.

## Run the seeded demo

Requires Node.js 22 or newer and npm. No Stripe account or credentials are needed.

```sh
npm ci
npm run dev
```

Open the local URL printed by Vite. `npm run dev` starts both the UI and the local API. For a built demo, run `npm run build` and `npm run preview`. Run `npm test` for the calculation, eligibility, persistence, retry, API, and failure checks. Node 22's built-in SQLite module prints an experimental-feature warning.

The demo uses seven fictional subscriptions. The backend estimates six supported cases with integer cents and preserves their seat quantities. A seventh has a fixed coupon: its proposed amount is unavailable and it is excluded from cohort totals. Percentage discounts apply to the full line and round once to the nearest cent. The cohort estimates remain **simulated**; the separate sandbox comparison checks only configured fictional subscriptions.

The preview API accepts only a proposed price in cents. Reviewers can save Approve or Reject with a rationale against the exact server-generated preview. SQLite stores the full immutable snapshot at `.data/reviews.sqlite` (override with `REVIEW_DB_PATH`); that directory is ignored by Git. Reloading shows the latest saved decision, and editing the proposal marks it as an earlier decision. An approval records a review only; it never updates a subscription or calls Stripe. See [the API contract](docs/preview-api.md) and [engineering journal](docs/engineering-journal.md) for the contract, decisions, and limitations.

## Optional Stripe sandbox comparison

The public demo works without Stripe. To compare four **separate**, fictional, discount-free subscriptions and one fictional three-seat subscription with a 15% coupon against Stripe’s test-mode next-invoice preview, create a sandbox and put `STRIPE_SECRET_KEY=sk_test_...` in an ignored `.env.local` file. The CLI's anonymous claimable sandbox also works with its temporary `rkcs_test_` key, which expires after seven days unless claimed. Never use a live key or real customers. Then run:

```sh
node --env-file=.env.local scripts/create-stripe-fixtures.mjs
node --env-file=.env.local scripts/add-discount-fixture.mjs
node --env-file=.env.local server/start.mjs
```

Build first with `npm run build`, then open the printed URL and select **Compare configured cases**. The first setup command creates one test product and price and four fictional customers and subscriptions. The second adds one three-seat fictional subscription with a 15% forever coupon, preserving the four existing fixtures. Their IDs stay in ignored `.data/stripe-fixtures.json`. The app’s verification route only retrieves subscriptions, coupons, and invoice previews. It does not apply a price change. Run each setup command once per sandbox cohort; both refuse to overwrite their saved case. Setup run IDs under `.data/` support retries with Stripe idempotency keys. Keep the private key on the server, and do not check `.env.local` or `.data/` into Git.

The comparison is deliberately narrower than the simulated cohort: one USD monthly licensed item with fixed quantity, no tax, pending changes, or extra invoice lines. Four cases have no discount; Common Ground has exactly one subscription-level 15% forever coupon. Stripe’s previewed invoice `total` after discount is compared to the simulated current and proposed amounts separately. The app checks the coupon, quantity, gross line, and discount arithmetic, then shows matches, mismatches, and uncomparable invoices explicitly. A comparison does not change a saved review snapshot or mark the full simulated cohort as verified. At $25.10 per seat, the local three-seat discount estimate differs from Stripe’s sandbox preview by one cent; see the recorded result. The frozen June 2025 scenario dates are illustrative; Stripe sandbox previews use the sandbox subscription’s actual next invoice at the time of the check.

See the [original four-case comparison](docs/stripe-sandbox-verification.md) and [percentage-discount comparison](docs/percentage-discount-comparison.md) for actual test runs and their limits.

This is a local, single-workspace portfolio demo with fictional customers. It has no authentication or tenant isolation, so do not deploy it as a shared service or enter real customer information.

The seeded scenario is frozen **as of June 1, 2025**. Its fictional next-invoice dates fall later that month. They are scenario dates, not claims about today's upcoming invoices.
