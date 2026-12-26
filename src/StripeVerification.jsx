import React from 'react';
import { comparisonApplies } from './verificationState.mjs';

const money = cents => new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(cents / 100);

export function StripeVerification({ preview }) {
  const [state, setState] = React.useState({ kind: 'idle' });
  React.useEffect(() => { setState({ kind: 'idle' }); }, [preview?.snapshotId]);
  const eligible = preview?.rows.filter(row => row.status === 'previewed' && row.input.discountPercent === 0) ?? [];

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
  return <section className="verification-section" aria-label="Stripe sandbox comparison">
    <div className="sectionhead"><div className="step">03</div><div><h2>Optional Stripe sandbox comparison</h2><p>Compare supported fictional cases against Stripe’s test-mode next-invoice previews.</p></div></div>
    <div className="verification-panel">
      <p>The cohort above remains a local simulation. This separate check can compare individual fictional cases; it does not verify the whole cohort. Percentage discounts and the fixed coupon are outside this comparison. Saved review snapshots keep the information known when they were recorded.</p>
      <button className="button subtle" disabled={!preview || state.kind === 'loading'} onClick={verify}>{state.kind === 'loading' ? 'Checking Stripe sandbox…' : `Compare ${eligible.length} eligible cases`}</button>
      {state.kind === 'error' && <p className="verification-error" role="alert">{state.message}</p>}
      {current && <div className="verification-results" aria-live="polite">
        <p><b>Stripe test-mode comparison</b> · {new Date(state.payload.provenance.checkedAt).toLocaleString()} · API {state.payload.provenance.apiVersion}. No billing change was applied.</p>
        {state.payload.results.length === 0 && <p>No configured fictional subscriptions were compared.</p>}
        <ul>{state.payload.results.map(result => {
          const row = preview.rows.find(item => item.customerId === result.customerId);
          return <li key={result.customerId}><b>{row?.input.name ?? result.customerId}: {result.status}</b>
            {result.status === 'uncomparable' ? <span>{result.reason}</span> : <><span>Current: simulated {money(result.simulated.currentAmountCents)} · Stripe {money(result.stripe.currentAmountCents)}</span><span>Proposed: simulated {money(result.simulated.proposedAmountCents)} · Stripe {money(result.stripe.proposedAmountCents)}</span><small>Stripe request IDs: {result.requestIds.current ?? 'unavailable'}, {result.requestIds.proposed ?? 'unavailable'}</small></>}</li>;
        })}</ul>
      </div>}
    </div>
  </section>;
}
