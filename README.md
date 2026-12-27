# Pricing Change Review

A SaaS merchant considering a per-seat subscription price increase needs to see who will pay more on the next invoice—and which bills need a closer look—before recording a decision. I built this fictional, review-only workspace to learn how to turn billing edge cases into a clear product workflow. It compares **simulated** next-invoice amounts across seven subscriptions and saves an immutable Approve or Reject snapshot. It never schedules or applies a price change and is not affiliated with Stripe.

**Observed edge case:** at $25.10 per seat, the local three-seat, 15% coupon estimate is **$64.01**, while Stripe’s sandbox next-invoice `total` is **$64.00**. The precise cause of the one-cent difference is unknown; the UI reports a mismatch rather than calling that estimate verified.

**Try it:** No hosted site is available yet. [Run the credential-free demo locally](#quickstart) · [60-second walkthrough](docs/demo/60-second-walkthrough.md) · [Five-case sandbox record](docs/percentage-discount-comparison.md) · [Engineering journal](docs/engineering-journal.md)

![Fictional review workspace showing a $20 to $25 per-seat proposal, seven subscriptions, a simulated $94 next-invoice increase, and an eight-seat customer](docs/demo/review-workspace.jpg)

The fictional $20 → $25 proposal estimates six subscriptions and a **+$94** next-invoice cohort change. Fieldnotes’ eight seats are preserved in its $160 → $200 estimate. The seventh subscription has a fixed coupon and no proposed amount; it is excluded from the aggregate.

## Engineering choices

- **Exclude unsupported bills:** a fixed coupon produces a warning and no proposed amount, so the cohort total never includes a guessed bill.
- **Preserve what was reviewed:** SQLite stores the server-generated proposal, cohort inputs, outputs, warnings, and provenance as an append-only decision snapshot. A changed proposal labels an old decision as earlier.
- **Retry uncertain saves safely:** the client retains the exact pending request; the server uses an idempotency key and fingerprint so the same request can be recovered without creating a second decision or accepting changed content. The [journal](docs/engineering-journal.md) records the tradeoffs and tests.

<details>
<summary>See the $25.10 sandbox mismatch</summary>

![Stripe sandbox comparison showing Common Ground's simulated $64.01 beside Stripe invoice.total $64.00, with request IDs collapsed](docs/demo/stripe-mismatch.jpg)

</details>

## Quickstart

Requires Node.js 22 or newer and npm. **No Stripe account or credentials are needed.**

```sh
npm ci
npm run dev
```

Open the local URL printed by Vite. `npm run dev` starts the UI and local API. Run `npm test` and `npm run build` for the offline checks and production build. Node 22’s built-in SQLite module prints an experimental-feature warning.

The seeded scenario is frozen **as of June 1, 2025**; its fictional renewal dates are scenario dates, not claims about today’s invoices. The backend uses integer cents and preserves seat quantities. Percentage discounts apply to the full line and round once. The cohort remains simulated even after a separate sandbox comparison. Decisions are stored in ignored `.data/reviews.sqlite` (override with `REVIEW_DB_PATH`). An approval records a review only. See the [API contract](docs/preview-api.md).

## Optional Stripe sandbox comparison

The separate check covers **five fictional test subscriptions**: four discount-free cases and one three-seat subscription with exactly one subscription-level 15% forever coupon. Each has one USD monthly licensed item with fixed quantity, no tax, proration, pending changes, or extra invoice lines. The app compares Stripe’s next-invoice `invoice.total` with each local current and proposed estimate; it does not verify the seeded cohort, Kindred’s separate discount case, or the fixed coupon. At $25.00 all five configured cases matched; at $25.10 four matched and the coupon case showed the one-cent mismatch above. [The comparison record](docs/percentage-discount-comparison.md) documents the observed amounts and limits.

To repeat it, use only a Stripe sandbox or test-mode secret in ignored `.env.local` as `STRIPE_SECRET_KEY=sk_test_...` (or the CLI’s temporary `rkcs_test_` key). Never use a live key or real customers. Run the fixture setup once per sandbox, then start the built app:

```sh
npm run build
node --env-file=.env.local scripts/create-stripe-fixtures.mjs
node --env-file=.env.local scripts/add-discount-fixture.mjs
node --env-file=.env.local server/start.mjs
```

Select **Compare configured cases**. Setup scripts refuse to overwrite saved fixtures; their IDs and retry run IDs stay under ignored `.data/`. The comparison route retrieves test subscriptions, coupons, and invoice previews only. It never updates billing or changes a saved review snapshot. The CLI’s anonymous sandbox key expires after seven days unless claimed.

## Scope and authorship

This is a local, single-workspace demo with no authentication, tenant isolation, real customer ingestion, or production use. Matthew Lopez directed the product scope, constraints, and review criteria and reviewed the resulting behavior and PRs. AI assistants contributed code, tests, documentation, and AI-assisted reviews; those reviews were not human peer review.
