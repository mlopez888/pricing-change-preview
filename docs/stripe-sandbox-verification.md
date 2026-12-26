# Stripe sandbox comparison record

On 2026-12-26 at 02:11:37 UTC, I compared four fictional subscriptions in an anonymous Stripe CLI sandbox with the local $20.00 → $25.00 per-seat preview. The sandbox used Stripe API version `2026-12-16.endive`. The local preview snapshot was `sha256:3ff1ecd067a75d282c9b31395dc98d7ddb71791390f6d60b9cb6d13567312706`. The sandbox comparison was transient and did not alter that snapshot or a saved review.

| Fictional subscription | Seats | Current: local / Stripe | Proposed: local / Stripe | Result | Stripe request IDs: current / proposed |
| --- | ---: | ---: | ---: | --- | --- |
| Northstar Studio | 1 | $20.00 / $20.00 | $25.00 / $25.00 | Match | `req_w0REGVo8qFD8fp` / `req_5o0AU5rBIPpyZR` |
| Fieldnotes | 8 | $160.00 / $160.00 | $200.00 / $200.00 | Match | `req_6Z0ZeCjP00IJvk` / `req_9fj0Cn2hnGgC1L` |
| Morrow Health | 2 | $40.00 / $40.00 | $50.00 / $50.00 | Match | `req_uIQZvtMUQmlCkX` / `req_Iaq17ZmreWAjAH` |
| Sunday Supply | 1 | $20.00 / $20.00 | $25.00 / $25.00 | Match | `req_NhH4kkcARzc1kj` / `req_joDEMenStMNgKC` |

The app retrieved each test subscription and called Stripe invoice preview for its current price and for an inline proposed price, preserving the existing subscription item and quantity with no proration. It compared exact invoice totals in cents after rejecting invoices with extra lines, tax, discounts, proration, or an unexpected currency or quantity. It did not update a subscription or create a payable invoice. The browser also displayed four matches at desktop and 390 px mobile widths.

This record verifies only these four discount-free sandbox cases at this time. It does not verify the six-row local cohort, percentage discounts, the fixed-coupon case, or June 2025 renewal dates. The anonymous sandbox key expires after seven days unless the sandbox is claimed, so a fresh sandbox and fixture setup may be needed to repeat the check. The credential-free demo and offline tests remain available without it. No credential or Stripe resource ID is included here.
