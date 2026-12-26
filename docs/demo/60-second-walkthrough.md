# 60-second walkthrough

Use the seeded, fictional demo. For a clean decision save, start the server with a new ignored database path, such as `REVIEW_DB_PATH=.data/demo-walkthrough.sqlite`; choose a different path if that file already exists. The public cohort preview needs no Stripe credentials. The optional comparison needs the ignored sandbox key and five fictional fixtures described in the [README](../../README.md#optional-stripe-sandbox-comparison).

| Time | On screen | Narration |
| --- | --- | --- |
| 0–10s | $20 → $25 proposal; seven subscriptions, six estimated, simulated +$94. Fieldnotes has eight seats and moves from $160 to $200. | “This shows the next-invoice impact of a proposed per-seat price, without applying it.” |
| 10–18s | Beacon Press fixed-coupon warning and unavailable proposed amount. | “The fixed coupon is outside this local model, so it is excluded from the total.” |
| 18–28s | Compare configured cases at $25; Common Ground has three seats, 15% off, and a $63.75 match. | “This separate Stripe sandbox check compares one fictional subscription, not the seeded cohort.” |
| 28–40s | Reject with “Review the fixed coupon separately before deciding.” Save and reload to show the decision and snapshot summary. | “The review records exactly what was known; it does not change a subscription.” |
| 40–48s | Change the proposed price to $25.10 and preview. Show “Earlier saved decision.” | “The $25 decision is now clearly labeled as earlier.” |
| 48–60s | Compare again and show Common Ground’s mismatch: simulated $64.01, Stripe $64.00. | “The one-cent difference is visible. Its exact cause is still unknown.” |

Keep `.env.local`, sandbox IDs, and `.data/` files outside any recording. Collapse the Stripe request IDs in the comparison UI.
