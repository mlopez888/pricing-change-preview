# Pricing Change Preview

A fictional SaaS merchant workspace for reviewing the **next-invoice impact** of a proposed monthly, per-seat subscription price change. This is a public portfolio demo. It does not schedule or apply billing changes and is not affiliated with Stripe.

## Run the seeded demo

Requires Node.js 22 or newer and npm. No Stripe account or credentials are needed.

```sh
npm ci
npm run dev
```

Open the local URL printed by Vite. For a production build, run `npm run build` and `npm run preview`.

Milestone 1 uses six fictional customers and browser-only simulated estimates. Values have not been verified by Stripe. Review decisions, persistence, backend preview contracts, and Stripe test-mode verification are planned later milestones.

The seeded scenario is frozen **as of June 1, 2025**. Its fictional next-invoice dates fall later that month. They are scenario dates, not claims about today's upcoming invoices.
