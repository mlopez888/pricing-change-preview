# Simulated preview contract

`POST /api/previews` accepts JSON `{ "proposedUnitAmountCents": 2500 }`. The API uses its own seeded fictional cohort; callers cannot supply customers. Prices are positive integer USD cents, capped at 10,000,000 cents per seat.

The response identifies `operation: "next_invoice_price_review"`, the fictional `asOfDate`, current and proposed unit prices, and `provenance: { kind: "simulated", verifiedByStripe: false }`. Each customer row includes an input snapshot, `status` (`previewed` or `unsupported`), nullable proposed amount and delta, and structured warnings. Cohort totals include only previewed rows and expose included and excluded counts.

`rows[].warnings` contain stable `code`, `severity` (`blocking` or `info`), and a merchant-facing `message`. The seeded fixed-coupon case returns `FIXED_AMOUNT_COUPON_UNSUPPORTED`, its known fictional current amount, and `null` for proposed amount and delta. A percentage-discount row returns `PERCENT_DISCOUNT_APPLIED` as an explanation. Other unsupported conditions include tax, trials, usage billing, multiple items, nonmonthly or non-USD plans, invalid quantity or discount, and inactive status. No unsupported row contributes to the cohort delta. Warnings that mention Stripe test mode refer to a separate manual check; this app's later Stripe verification path covers supported cases only.

Supported local calculations cover one active monthly USD licensed item with a fixed positive quantity, no tax or proration, and an optional integer percentage discount. They multiply unit cents by quantity and round the discounted line total once. These are local assumptions, not a reproduction of all Stripe invoice behavior.

Malformed proposals return HTTP 400 with `INVALID_PROPOSED_PRICE`; malformed JSON returns `INVALID_JSON`. The HTTP layer returns 405 for a wrong method, 415 for a non-JSON request, and 413 for an oversized body. Unsupported customer configurations return HTTP 200 with a row warning and no proposed amount. The API does not schedule or apply a subscription change. Stripe test-mode verification is a later, required milestone.
