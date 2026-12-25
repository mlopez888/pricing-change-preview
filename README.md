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

The preview API accepts only a proposed price in cents. Reviewers can save Approve or Reject with a rationale against the exact server-generated preview. SQLite stores the full immutable snapshot at `.data/reviews.sqlite` (override with `REVIEW_DB_PATH`); that directory is ignored by Git. Reloading shows the latest saved decision, and editing the proposal marks it as an earlier decision. An approval records a review only; it never updates a subscription or calls Stripe. See [the API contract](docs/preview-api.md) and [engineering journal](docs/engineering-journal.md) for the contract, decisions, and limitations. Stripe test-mode verification remains a required later milestone.

This is a local, single-workspace portfolio demo with fictional customers. It has no authentication or tenant isolation, so do not deploy it as a shared service or enter real customer information.

The seeded scenario is frozen **as of June 1, 2025**. Its fictional next-invoice dates fall later that month. They are scenario dates, not claims about today's upcoming invoices.
