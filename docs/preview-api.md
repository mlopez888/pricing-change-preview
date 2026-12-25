# Simulated preview contract

`POST /api/previews` accepts JSON `{ "proposedUnitAmountCents": 2500 }`. The API uses its own seeded fictional cohort; callers cannot supply customers. Prices are positive integer USD cents, capped at 10,000,000 cents per seat.

The response identifies `operation: "next_invoice_price_review"`, the fictional `asOfDate`, current and proposed unit prices, and `provenance: { kind: "simulated", verifiedByStripe: false }`. Each customer row includes an input snapshot, `status` (`previewed` or `unsupported`), nullable proposed amount and delta, and structured warnings. Cohort totals include only previewed rows and expose included and excluded counts.

Malformed proposals return HTTP 400 with `INVALID_PROPOSED_PRICE`. Unsupported customer configurations return HTTP 200 with a row warning and no proposed amount. The API does not schedule or apply a subscription change. Stripe test-mode verification is a later, required milestone.
