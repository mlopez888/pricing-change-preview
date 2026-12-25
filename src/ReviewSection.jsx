import React from 'react';
import { ArrowDownRight, Check, CircleAlert, Clock3, ShieldCheck } from 'lucide-react';
import { fetchLatestReview, fetchReviewByRequestKey, recordReview } from './reviewApi.mjs';
import { isDuplicateDraft, reviewAppliesToPreview } from './reviewState.mjs';

const STORAGE_KEY = 'pricing-review-pending-attempt';
const money = cents => cents == null ? '—' : new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(cents / 100);
const signedMoney = cents => cents == null ? '—' : `${cents > 0 ? '+' : ''}${money(cents)}`;
const recordedAtLabel = value => `${new Date(value).toLocaleString('en-US', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'UTC' })} UTC`;

function readPending() {
  try {
    const value = JSON.parse(sessionStorage.getItem(STORAGE_KEY));
    return value && typeof value.idempotencyKey === 'string' && typeof value.snapshotId === 'string' &&
      Number.isSafeInteger(value.proposedUnitAmountCents) && ['approve', 'reject'].includes(value.decision) &&
      typeof value.rationale === 'string' ? value : null;
  } catch { return null; }
}
function clearPending() { sessionStorage.removeItem(STORAGE_KEY); }

export function ReviewSection({ preview, onRefreshPreview }) {
  const [latest, setLatest] = React.useState(null);
  const [loadState, setLoadState] = React.useState('loading');
  const [decision, setDecision] = React.useState('');
  const [rationale, setRationale] = React.useState('');
  const [pending, setPending] = React.useState(readPending);
  const [saveState, setSaveState] = React.useState(pending ? 'checking' : 'idle');
  const [saveError, setSaveError] = React.useState('');
  const inFlight = React.useRef(false);

  React.useEffect(() => {
    let active = true;
    async function load() {
      try {
        const review = await fetchLatestReview();
        if (active) { setLatest(review); setLoadState('ready'); }
      } catch { if (active) setLoadState('error'); }
      if (!pending || !active) return;
      setDecision(pending.decision);
      setRationale(pending.rationale);
      try {
        const review = await fetchReviewByRequestKey(pending.idempotencyKey);
        if (!active) return;
        if (review) {
          if (!isDuplicateDraft(review, pending)) {
            clearPending();
            setPending(null);
            setSaveState('error');
            setSaveError('The stored retry key belongs to a different decision. This attempted decision was not confirmed; start a new review.');
            return;
          }
          // A newer review may already exist. Reload latest instead of replacing it with this retry.
          try {
            const newest = await fetchLatestReview();
            if (!active) return;
            setLatest(newest ?? review);
            setLoadState('ready');
          } catch { if (active) { setLatest(review); setLoadState('ready'); } }
          clearPending();
          setPending(null);
          setSaveState('saved');
        } else {
          setSaveState('uncertain');
          setSaveError('The earlier save may not have completed. Retry with the same request key to confirm it.');
        }
      } catch {
        if (active) {
          setSaveState('uncertain');
          setSaveError('Could not check the earlier save. Retrying uses the same request key, so it cannot create a duplicate.');
        }
      }
    }
    load();
    return () => { active = false; };
  }, []);

  async function submit(body) {
    if (inFlight.current) return;
    inFlight.current = true;
    try { sessionStorage.setItem(STORAGE_KEY, JSON.stringify(body)); }
    catch {
      inFlight.current = false;
      setSaveState('error');
      setSaveError('This browser could not retain a retry key. Enable session storage before recording a decision.');
      return;
    }
    setPending(body);
    setSaveState('saving');
    setSaveError('');
    try {
      const result = await recordReview(body);
      setLatest(result.review);
      setLoadState('ready');
      clearPending();
      setPending(null);
      setSaveState('saved');
    } catch (error) {
      if (['INVALID_REVIEW', 'STALE_PREVIEW', 'IDEMPOTENCY_CONFLICT'].includes(error.code)) {
        clearPending();
        setPending(null);
        setSaveState('error');
        setSaveError(error.message);
        if (error.code === 'STALE_PREVIEW') onRefreshPreview();
      } else {
        setSaveState('uncertain');
        setSaveError('Save outcome is unknown. Retry this exact decision to confirm it without creating a duplicate.');
      }
    } finally { inFlight.current = false; }
  }

  function recordCurrent() {
    if (!preview || pending || duplicateDraft || !['approve', 'reject'].includes(decision) || rationale.trim().length < 8 || rationale.trim().length > 300) return;
    submit({ proposedUnitAmountCents: preview.proposedUnitAmountCents, snapshotId: preview.snapshotId,
      decision, rationale: rationale.trim(), idempotencyKey: crypto.randomUUID() });
  }

  const applies = reviewAppliesToPreview(latest, preview);
  const duplicateDraft = isDuplicateDraft(latest, preview && { proposedUnitAmountCents: preview.proposedUnitAmountCents, snapshotId: preview.snapshotId, decision, rationale });
  const canRecord = Boolean(preview && !pending && !duplicateDraft && !inFlight.current && ['approve', 'reject'].includes(decision) && rationale.trim().length >= 8 && rationale.trim().length <= 300);

  return <section className="review-section" id="decision">
    <div className="sectionhead"><div className="step">03</div><div><h2>Review decision</h2><p>Record a decision about this exact simulated preview.</p></div></div>
    {loadState === 'error' && <div className="review-alert" role="alert">Saved reviews could not be loaded. <button className="text-button" onClick={() => { setLoadState('loading'); fetchLatestReview().then(review => { setLatest(review); setLoadState('ready'); }).catch(() => setLoadState('error')); }}>Try again</button></div>}
    {loadState === 'loading' && <div className="review-alert" role="status">Checking saved reviews…</div>}
    {latest && <div className={applies ? 'saved-review current' : 'saved-review earlier'}>
      <div className="saved-review-heading"><div className="saved-review-icon">{applies ? <Check size={17}/> : <Clock3 size={17}/>}</div><div><b>{applies ? 'Saved decision for this preview' : 'Earlier saved decision'}</b><p>{applies ? 'This decision matches the current proposal and cohort snapshot.' : preview ? 'This decision does not apply to the current proposal or cohort snapshot.' : 'Compare with a valid current preview to check whether it still applies.'}</p></div><span className={latest.decision === 'approve' ? 'decision-badge approved' : 'decision-badge rejected'}>{latest.decision === 'approve' ? 'Approved' : 'Rejected'}</span></div>
      <div className="saved-review-grid"><div><small>RECORDED</small><strong>{recordedAtLabel(latest.recordedAt)}</strong></div><div><small>PROPOSAL REVIEWED</small><strong>{money(latest.proposedUnitAmountCents)} / seat</strong></div><div><small>COHORT IN SNAPSHOT</small><strong>{latest.snapshot.totals.includedCount} of {latest.snapshot.rows.length} estimated</strong></div><div><small>SIMULATED CHANGE</small><strong>{signedMoney(latest.snapshot.totals.deltaCents)}</strong></div></div>
      <p className="saved-rationale"><b>Rationale:</b> {latest.rationale}</p>
      <details className="snapshot-details"><summary>View saved snapshot details</summary><p><b>Snapshot ID:</b> <code>{latest.snapshotId}</code></p><p><b>Provenance:</b> {latest.snapshot.provenance.kind}; Stripe verified: no. Warnings and exclusions below are from the recorded snapshot.</p><ul>{latest.snapshot.rows.map(row => <li key={row.customerId}>{row.input.name}: {money(row.currentAmountCents)} → {money(row.proposedAmountCents)} ({signedMoney(row.deltaCents)}){row.warnings.length ? ` · ${row.warnings.map(warning => warning.code).join(', ')}` : ''}</li>)}</ul></details>
      <p className="review-only"><ShieldCheck size={14}/> This records a review only. No subscription was changed or scheduled.</p>
    </div>}
    {loadState === 'ready' && !latest && <div className="review-alert">No decision has been recorded yet.</div>}
    <div className="decision-form">
      <div className="decision-context"><b>Current preview</b><span>{preview ? `${money(preview.proposedUnitAmountCents)} per seat · ${preview.totals.includedCount} of ${preview.rows.length} estimated · ${preview.totals.excludedCount} excluded` : 'Enter a valid price and wait for the preview.'}</span></div>
      <fieldset disabled={Boolean(pending)}><legend>Choose a review decision</legend><div className="decision-options"><label className={decision === 'approve' ? 'decision-option selected' : 'decision-option'}><input type="radio" name="decision" value="approve" checked={decision === 'approve'} onChange={() => setDecision('approve')}/><span><b>Approve</b><small>Record that you are comfortable with this proposal.</small></span></label><label className={decision === 'reject' ? 'decision-option selected' : 'decision-option'}><input type="radio" name="decision" value="reject" checked={decision === 'reject'} onChange={() => setDecision('reject')}/><span><b>Reject</b><small>Record why this proposal needs revision.</small></span></label></div></fieldset>
      <label className="rationale-label" htmlFor="review-rationale">Rationale <span>8–300 characters</span></label><textarea id="review-rationale" maxLength="300" value={rationale} disabled={Boolean(pending)} onChange={event => setRationale(event.target.value)} placeholder="Explain the decision, including any unsupported customers…"/>
      <div className="decision-actions"><span>{rationale.trim().length}/300 characters</span><button className="button primary" disabled={!canRecord} onClick={recordCurrent}>{saveState === 'saving' ? 'Recording…' : 'Record decision'} <ArrowDownRight size={15}/></button></div>
      {duplicateDraft && <div className="review-alert" role="status">This exact decision and rationale are already saved for the current preview.</div>}
      {pending && saveState === 'checking' && <div className="review-alert" role="status">Checking an interrupted save…</div>}
      {saveError && <div className="review-alert error" role="alert"><CircleAlert size={15}/><span>{saveError}</span></div>}
      {pending && saveState === 'uncertain' && <button className="button subtle retry-save" onClick={() => submit(pending)}>Retry the same decision for {money(pending.proposedUnitAmountCents)}</button>}
      {saveState === 'saved' && !pending && <div className="review-alert success" role="status"><Check size={15}/> Decision recorded. The snapshot above is saved.</div>}
      <p className="review-only"><ShieldCheck size={14}/> Approval records a review decision only. It never changes a subscription or contacts Stripe.</p>
    </div>
  </section>;
}
