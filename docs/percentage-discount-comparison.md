# Percentage-discount sandbox comparison

Stripe's [invoice preview API](https://docs.stripe.com/api/invoices/create_preview) includes applicable discounts in the next-invoice preview. Its [invoice reference](https://docs.stripe.com/api/invoices/object) defines `total` as the total after discounts and taxes, while `amount_due` can also reflect customer balance or payment rules. [Coupon documentation](https://docs.stripe.com/billing/subscriptions/coupons) distinguishes a coupon from the subscription discount created when it is applied. This comparison uses `invoice.total` for one fictional, tax-free, three-seat USD monthly subscription with one subscription-level 15% forever coupon.

The same fixture was checked at three proposed per-seat prices on 2026-12-26 UTC. These are actual anonymous Stripe sandbox preview responses, not offline test results. Current price was $20.00 per seat in each run; both the local and Stripe current totals were $51.00 after a $9.00 coupon on $60.00 gross.

| Proposed seat price | Three-seat gross | Stripe coupon | Local proposed estimate | Stripe `invoice.total` | Result | Stripe proposed-preview request ID |
| --- | ---: | ---: | ---: | ---: | --- | --- |
| $25.00 | $75.00 | $11.25 | $63.75 | $63.75 | Match | `req_C8ofIhvMt8EIpT` |
| $25.01 | $75.03 | $11.25 | $63.78 | $63.78 | Match | `req_OkW6c8O7urTACl` |
| $25.10 | $75.30 | $11.30 | $64.01 | $64.00 | **Mismatch: Stripe is $0.01 lower** | `req_lvFNbTLh2ayed7` |

The $25.00, $25.01, and $25.10 comparisons completed at 02:26:15, 02:26:19, and 02:26:24 UTC, respectively, using Stripe API version `2026-12-16.endive`. The $25.10 local snapshot ID was `sha256:721ca6a019e7c07bc45fe4dca8378d108c663acc449d657f2bbba1d156004073`; it was not saved as a review. The four original discount-free cases still matched in all three runs. At $25.00, Northstar was $20.00 → $25.00, Fieldnotes (eight seats) $160.00 → $200.00, Morrow $40.00 → $50.00, and Sunday $20.00 → $25.00 in both local and Stripe previews. The [Milestone 4 record](stripe-sandbox-verification.md) preserves earlier four-case request IDs.

At the half-cent boundary, the local calculation rounds the **net** $64.005 to $64.01. Stripe reported a $11.30 discount on a $75.30 gross line, yielding a $64.00 total. This observation does not establish Stripe's general rounding algorithm or the precise cause of the difference. The app leaves the local calculation unchanged and shows a mismatch with both amounts and Stripe's gross and coupon values.

This check does not verify the whole seeded cohort, Kindred's separate percentage-discount case, the fixed coupon, taxes, prorations, or June 2025 dates. The local cohort remains simulated, and saved review snapshots remain as recorded. No live-mode resource, charge, invoice creation, or subscription update was used. The private test key and fixture IDs are ignored by Git.
