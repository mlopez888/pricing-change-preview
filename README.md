# Pricing Change Preview

A fictional SaaS merchant workspace for reviewing the **next-invoice impact** of a proposed monthly, per-seat subscription price change. This is a public portfolio demo. It does not schedule or apply billing changes and is not affiliated with Stripe.

## Run the seeded demo

Requires Node.js 22 or newer and npm. No Stripe account or credentials are needed.

```sh
npm ci
npm run dev
```

Open the local URL printed by Vite. `npm run dev` starts both the UI and the local preview API. For a built demo, run `npm run build` and `npm run preview`. Run `npm test` for the calculation, eligibility, API, and failure checks.

The demo uses seven fictional subscriptions. The backend estimates six supported cases with integer cents and preserves their seat quantities. A seventh has a fixed coupon: its proposed amount is unavailable and it is excluded from cohort totals. Percentage discounts apply to the full line and round once to the nearest cent. All estimates are **simulated** and have not been verified by Stripe.

The preview API accepts only a proposed price in cents. It never schedules or applies a change. See [the API contract](docs/preview-api.md) for request, response, warning, and failure details. Review decisions, persistence, and Stripe test-mode verification remain later milestones; test-mode verification is required for the final project.

The seeded scenario is frozen **as of June 1, 2025**. Its fictional next-invoice dates fall later that month. They are scenario dates, not claims about today's upcoming invoices.
