import React from 'react';
import { comparisonApplies } from './verificationState.mjs';

const money = cents => new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(cents / 100);

export function StripeVerification({ preview }) {
  const [state, setState] = React.useState({ kind: 'idle' });
  React.useEffect(() => { setState({ kind: 'idle' }); }, [preview?.snapshotId]);

  async function verify() {
    if (!preview) return;
    setState({ kind: 'loading' });
    try {
      const response = await fetch('/api/stripe-verifications', { method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ proposedUnitAmountCents: preview.proposedUnitAmountCents, snapshotId: preview.snapshotId }) });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error?.message ?? 'Verification unavailable.');
      setState({ kind: 'ready', payload });
    } catch (error) { setState({ kind: 'error', message: error.message }); }
  }

  const current = comparisonApplies(state, preview);
  const checkedAt = current ? new Date(state.payload.provenance.checkedAt).toLocaleString() : null;
  return <section className="verification-section" aria-label="Stripe sandbox comparison">
    <div className="sectionhead"><div className="step">03</div><div><h2>Optional Stripe sandbox comparison</h2><p>Compare supported fictional cases against Stripe’s test-mode next-invoice previews.</p></div></div>
    <div className="verification-panel">
      <p>The cohort above remains a local simulation. This separate check can compare four discount-free fictional cases and, when configured, Common Ground’s three-seat 15% subscription coupon. Kindred’s percentage discount and the fixed coupon remain local-only. Saved review snapshots keep the information known when they were recorded.</p>
      <button className="button subtle" disabled={!preview || state.kind === 'loading'} onClick={verify}>{state.kind === 'loading' ? 'Checking Stripe sandbox…' : 'Compare configured cases'}</button>
      {state.kind === 'error' && <p className="verification-error" role="alert">{state.message}</p>}
      {current && <div className="verification-results" aria-live="polite">
        <p><b>Stripe test-mode comparison</b> · {checkedAt} · API {state.payload.provenance.apiVersion}. No billing change was applied.</p>
        {state.payload.results.length === 0 && <p>No configured fictional subscriptions were compared.</p>}
        <ul>{state.payload.results.map(result => {
          const row = preview.rows.find(item => item.customerId === result.customerId);
          return <li key={result.customerId} className={result.status}><b>{row?.input.name ?? result.customerId}: {result.status}</b>
            {result.status === 'uncomparable' ? <><span>{result.reason}</span><small>Attempted {checkedAt}; no Stripe amount was comparable. The local estimate remains simulated.</small></>
              : <><small>Checked Stripe {result.checkedField} for the next invoice on {checkedAt} · {result.quantity} {result.quantity === 1 ? 'seat' : 'seats'} · {result.discountPercent ? `${result.discountPercent}% subscription coupon` : 'no discount'}. Local estimates remain simulated.</small>
                <span>Current: simulated {money(result.simulated.currentAmountCents)} · Stripe {money(result.stripe.currentAmountCents)}</span>
                <span>Proposed: simulated {money(result.simulated.proposedAmountCents)} · Stripe {money(result.stripe.proposedAmountCents)}</span>
                {result.discountPercent > 0 && <span>Stripe gross / coupon: current {money(result.stripe.currentGrossCents)} / −{money(result.stripe.currentDiscountCents)}; proposed {money(result.stripe.proposedGrossCents)} / −{money(result.stripe.proposedDiscountCents)}</span>}
                <details className="snapshot-details"><summary>Stripe request IDs</summary><small>{result.requestIds.current ?? 'unavailable'}, {result.requestIds.proposed ?? 'unavailable'}</small></details></>}</li>;
        })}</ul>
      </div>}
    </div>
  </section>;
}
