# Engineering journal

Short notes for explaining Milestones 3 and 4. The fictional scenario is frozen as of June 1, 2025; its local amounts remain labeled simulated.

## Decisions

| Question | Options considered | Choice and tradeoff | Supporting behavior |
| --- | --- | --- | --- |
| What exactly is reviewed? | Save a price and recompute later; save the full preview | Save the full server-generated preview as an append-only SQLite row. It uses more space for seven rows but preserves the exact inputs, outputs, warnings, and provenance when seeds change. | `tests/reviews.test.mjs` reopens the database and changes seed data. |
| How is a stale preview detected? | Trust the client payload; compare a content digest | Hash canonical preview content and recompute it before saving. A seed or proposal change requires a fresh preview; the hash is for identity, not security. | `tests/reviewService.test.mjs` rejects stale snapshots; `tests/snapshot.test.mjs` checks canonicalization. |
| What happens if the save response is lost? | Retry with a new request; reuse the original request key | Store an idempotency key and request fingerprint. The UI retains the exact request in session storage, checks by key after reload, and offers a same-key retry. The pending request blocks decision-form edits until resolved, which favors clarity over convenience. | `tests/http.test.mjs` replays a save; `tests/reviews.test.mjs` rejects key reuse with changed content. |
| Does Approve change billing? | Apply a subscription change; record a review only | Record a decision only. The small app does not schedule changes or contact Stripe. | The review service writes only to SQLite; the UI labels the action review only. |
| How is a previous approval displayed after an edit? | Hide it; show it as current; show it as earlier | Show the saved price and cohort summary but mark it “Earlier saved decision” unless the current preview has the same snapshot ID and price. This keeps history visible without implying approval of a new proposal. | `tests/reviewClient.test.mjs` checks changed price and seed data; desktop and mobile browser walkthroughs. |
| What can Stripe verify without implying a billing update? | Recalculate invoices locally; preview a test subscription; update a test subscription | Use Stripe’s `create_preview` endpoint twice for a separate fictional test subscription: existing price, then an inline proposed price with the same item ID and quantity and no proration. This adds sandbox setup but never applies a change. | `tests/stripeVerification.test.mjs` checks request fields and quantity; the endpoint has no subscription update call. |
| Which cohort cases qualify for a direct comparison? | All supported local rows; discount-free rows only | Compare only discount-free rows with one uncomplicated renewal line. Percentage coupons can change invoice totals according to their configuration, so they remain local-only until their semantics can be verified separately. Additional lines, tax, discounts, or wrong quantities become “uncomparable.” | `tests/stripeVerification.test.mjs` covers multi-seat, mismatch, and extra-line outcomes. |
| Should a later Stripe comparison modify a saved decision? | Add verification to the old snapshot; keep it separate | Keep comparisons transient and keyed by the current preview snapshot ID. Prior SQLite review snapshots retain the exact simulated provenance known at save time. | Existing snapshot persistence tests and a comparison result with a separate provenance object. |
| How should the cohort be labeled after some test cases match? | Call the cohort Stripe-verified; keep saying no amount was checked; describe the boundary | Keep “simulated preview” and state that it is not a Stripe invoice. Show per-case matches only in the separate comparison panel. This avoids a false whole-cohort claim without denying a valid individual comparison. | The UI copy and per-case result contract in `src/StripeVerification.jsx`. |

## Bugs encountered

| Symptom | Root cause | Fix and verification |
| --- | --- | --- |
| After saving, the same decision and rationale could be submitted again from the form. | The form checked only validity and pending state after a successful save. | Disable recording when the draft matches the latest saved decision for that snapshot. `tests/reviewClient.test.mjs` covers matching and changed drafts. |
| A review storage failure returned “Preview unavailable.” | The HTTP catch path used one generic message for preview and review routes. | Return “Review storage unavailable.” for review routes and retain HTTP 500. `tests/http.test.mjs` injects a failed save. |
| An AI-assisted PR review found a render where a newly typed price could appear beside the previous preview's “Saved decision” label. | The previous preview was cleared in a React effect after rendering the new input. | Derive the current preview from the typed price during render, so an unmatched preview is unavailable immediately. A Chrome check of a $30 → $31 edit showed “Earlier saved decision.” |
| An AI-assisted PR review found that request-key recovery could report success for an inconsistent pending request. | Recovery accepted any review returned for the stored key without comparing its decision fields. | Compare proposal, snapshot ID, decision, and rationale before confirming the save. `tests/reviewClient.test.mjs` covers mismatch cases. |
| The first Milestone 4 test run rejected every comparison request. | `createPreview` accepts only the proposed amount, while verification also needs a snapshot ID. The new route passed both fields directly to `createPreview`. | Validate the two-field verification request and pass only its amount into `createPreview`; `tests/stripeVerification.test.mjs` now covers stale and valid requests. |
| The built page rendered blank on first load. | The comparison component considered `undefined === undefined` a current result before either preview or result existed, then read missing provenance. | Require a ready result and a real preview before showing comparison results; `tests/verificationState.test.mjs` covers first load and stale results. |

## Open questions and limitations

- Actual Stripe sandbox results require a private test key and fictional subscriptions. Offline tests use mocked Stripe responses and do not establish real billing agreement.
- Percentage discounts and fixed coupons remain outside the Stripe comparison. The app does not claim verification for them.
- Stripe’s actual upcoming invoice timing differs from the frozen June 2025 fictional dates. Comparison is for the same price and quantity under a current sandbox renewal, with extra invoice components rejected.
- The seeded demo has no authentication, tenant isolation, or real customer ingestion. A saved review is shared within one local database.
- Node 22's built-in `node:sqlite` API is experimental. The app depends on that runtime and prints its warning.
- The UI shows the latest review, while older append-only reviews remain retrievable by ID. There is no review-history screen or migration system.
- Session storage retains an interrupted submission within its browser tab. Losing that storage prevents automatic request-key recovery, although the saved review remains in SQLite.
