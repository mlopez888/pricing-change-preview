# Simulated preview contract

`POST /api/previews` accepts JSON `{ "proposedUnitAmountCents": 2500 }`. The API uses its own seeded fictional cohort; callers cannot supply customers. Prices are positive integer USD cents, capped at 10,000,000 cents per seat.

The response identifies `operation: "next_invoice_price_review"`, the fictional `asOfDate`, current and proposed unit prices, and `provenance: { kind: "simulated", verifiedByStripe: false }`. It also includes `snapshotId`, a `sha256:` digest of the canonical preview content. Each customer row includes an input snapshot, `status` (`previewed` or `unsupported`), nullable proposed amount and delta, and structured warnings. Cohort totals include only previewed rows and expose included and excluded counts.

`rows[].warnings` contain stable `code`, `severity` (`blocking` or `info`), and a merchant-facing `message`. The seeded fixed-coupon case returns `FIXED_AMOUNT_COUPON_UNSUPPORTED`, its known fictional current amount, and `null` for proposed amount and delta. A percentage-discount row returns `PERCENT_DISCOUNT_APPLIED` as an explanation. Other unsupported conditions include tax, trials, usage billing, multiple items, nonmonthly or non-USD plans, invalid quantity or discount, and inactive status. No unsupported row contributes to the cohort delta. Warnings that mention Stripe test mode refer to a separate manual check; this app's later Stripe verification path covers supported cases only.

Supported local calculations cover one active monthly USD licensed item with a fixed positive quantity, no tax or proration, and an optional integer percentage discount. They multiply unit cents by quantity and round the discounted line total once. These are local assumptions, not a reproduction of all Stripe invoice behavior.

Malformed proposals return HTTP 400 with `INVALID_PROPOSED_PRICE`; malformed JSON returns `INVALID_JSON`. The HTTP layer returns 405 for a wrong method, 415 for a non-JSON request, and 413 for an oversized body. Unsupported customer configurations return HTTP 200 with a row warning and no proposed amount. The API does not schedule or apply a subscription change.

## Stripe test-mode comparison

`POST /api/stripe-verifications` accepts exactly `{ "proposedUnitAmountCents": 2500, "snapshotId": "sha256:<current preview ID>" }`. It is opt-in and requires a server-side `sk_test_` sandbox secret or Stripe CLI claimable-sandbox `rkcs_test_` secret and a local ignored fixture map. Missing or live keys return `TEST_KEY_REQUIRED` before any Stripe request. A changed snapshot returns HTTP 409 `STALE_PREVIEW`. No credential is accepted in the request body or sent to the browser.

The server retrieves each configured fictional subscription, checks it against the local case, and calls Stripe’s `POST /v1/invoices/create_preview` for the current subscription and a proposed inline monthly price. It preserves the existing item ID and quantity and sets `subscription_details.proration_behavior=none`. It requests `preview_mode=next`. Four discount-free cases remain supported. A fifth case, Common Ground, requires exactly one subscription-level 15% forever coupon matching the local scenario. Other percentage-discount rows remain unconfigured and are not compared.

The compared field is invoice `total`, which Stripe defines as the total after discounts and taxes; `amount_due` can reflect customer balance and payment rules. A comparable invoice must have one USD subscription-item line belonging to the expected item and quantity, with no proration, tax, or extra adjustment. For Common Ground, the server also checks the coupon identity and percentage, gross line amount, one matching discount amount, and gross-minus-discount arithmetic. It compares current and proposed `total` separately. It does **not** require the Stripe discount amount to equal the local rounding assumption, because that would hide a real mismatch.

The response has the local `snapshotId`, separate `{ kind: "stripe_test_mode_comparison", apiVersion, checkedAt }` provenance, and per-customer results: `match`, `mismatch`, or `uncomparable`. Comparable results identify `invoice.total`, seat quantity, and discount percentage, and contain exact simulated and Stripe cent amounts, Stripe gross and discount amounts, and request IDs. Uncomparable results contain a reason and no Stripe amount claim. A missing fixture produces no result for that row. This endpoint does not write to SQLite, change a prior review, create an invoice, or update a subscription. Fixture creation is a separate explicit test-mode setup script.

## Review decisions

`POST /api/reviews` accepts exactly these fields:

```json
{
  "proposedUnitAmountCents": 2500,
  "snapshotId": "sha256:<64 lowercase hex characters from POST /api/previews>",
  "decision": "approve",
  "rationale": "Reviewed the six supported estimates.",
  "idempotencyKey": "<new UUID v4 for this exact submission>"
}
```

`decision` is `approve` or `reject`; the trimmed rationale must be 8–300 characters. The server recomputes the preview from its current fictional cohort and rejects a changed snapshot with HTTP 409 `STALE_PREVIEW`. Clients cannot submit calculated amounts or customer rows. A successful new save returns HTTP 201 `{ "review": { ... }, "replayed": false }`. A replay of the *same* request with the same key returns HTTP 200, the original review, and `replayed: true`; reusing a key with different request content returns HTTP 409 `IDEMPOTENCY_CONFLICT`. Malformed review requests return HTTP 400 `INVALID_REVIEW`. Storage failures return HTTP 500 `INTERNAL_ERROR` without claiming the review was saved.

The review contains an ID, `snapshotId`, the complete saved `snapshot`, proposed price, decision, rationale, and UTC `recordedAt`. The snapshot includes proposal, cohort inputs, calculated outputs, warnings, assumptions, and simulated provenance. SQLite stores reviews as append-only rows and rejects updates and deletes. The SHA-256 ID detects content changes; it is not an authorization or authentication mechanism.

`GET /api/reviews/latest` returns `{ "review": null }` before any save or the latest review afterward. `GET /api/reviews/{id}` retrieves one saved review. `GET /api/reviews/requests/{idempotencyKey}` returns the review for a possibly interrupted request or `null`. Before sending a review, the UI keeps the exact request and key in session storage. On an uncertain response it offers a retry of the *same* request; after reload it first checks the key. One logical submission cannot create two records. A changed decision or rationale needs a new key. An earlier decision applies to the current UI preview only when both snapshot ID and proposed price match. These endpoints operate on one local demo workspace; there is no user or tenant model.
