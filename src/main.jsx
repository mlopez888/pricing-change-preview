import React from 'react';
import { createRoot } from 'react-dom/client';
import { ArrowDownRight, ArrowUpRight, Bell, Check, ChevronDown, CircleAlert, CircleHelp, Clock3, Command, Ellipsis, FileText, LayoutDashboard, LifeBuoy, Settings2, ShieldCheck, Sparkles, Users, WalletCards } from 'lucide-react';
import { fetchPreview } from './previewApi.mjs';
import { centsFromPrice, percentChangeLabel } from './price.mjs';
import { ReviewSection } from './ReviewSection.jsx';
import { StripeVerification } from './StripeVerification.jsx';
import './style.css';

const money = cents => cents == null ? '—' : new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(cents / 100);
const signedMoney = cents => cents == null ? '—' : `${cents > 0 ? '+' : ''}${money(cents)}`;
const dateLabel = date => date ? new Date(`${date}T00:00:00Z`).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' }) : 'Loading…';
function customerTag(input) {
  if (input.fixedCouponCents != null) return 'Fixed coupon';
  if (input.discountPercent) return `${input.discountPercent}% off`;
  return 'Standard';
}

function App() {
  const [priceText, setPriceText] = React.useState('25');
  const [previewResponse, setPreview] = React.useState(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState(null);
  const [retry, setRetry] = React.useState(0);
  const cents = centsFromPrice(priceText);
  const preview = previewResponse?.proposedUnitAmountCents === cents ? previewResponse : null;

  React.useEffect(() => {
    if (cents === null) {
      setPreview(null);
      setLoading(false);
      setError('Enter a price from $0.01 to $100,000.00, with at most two decimal places.');
      return;
    }
    const controller = new AbortController();
    setLoading(true);
    setError(null);
    setPreview(null);
    fetchPreview(cents, { signal: controller.signal })
      .then(result => { if (!controller.signal.aborted) { setPreview(result); setLoading(false); } })
      .catch(cause => {
        if (controller.signal.aborted) return;
        setError(cause.message || 'Preview unavailable.');
        setLoading(false);
      });
    return () => controller.abort();
  }, [cents, retry]);

  const rows = preview?.rows ?? [];
  const totals = preview?.totals;
  const excluded = totals?.excludedCount ?? 0;
  const percentChange = preview ? percentChangeLabel(preview.currentUnitAmountCents, preview.proposedUnitAmountCents) : null;

  return <div className="app">
    <aside className="sidebar">
      <div className="brand"><div className="brandmark"><WalletCards size={18}/></div><span>ledgerly</span><ChevronDown size={14}/></div>
      <div className="workspace"><div className="workicon">S</div><div><b>Solstice Labs</b><small>Free workspace</small></div><ChevronDown size={14}/></div>
      <div className="navlabel">WORKSPACE</div>
      <nav><a><LayoutDashboard/>Overview</a><a><Users/>Customers</a><a><WalletCards/>Subscriptions</a><a className="active"><FileText/>Price reviews<span className="navdot"/></a></nav>
      <div className="sidebottom"><a><Settings2/>Settings</a><a><LifeBuoy/>Help & support</a><div className="profile"><div className="avatar me">ML</div><div><b>Matthew Lopez</b><small>Owner</small></div><Ellipsis size={17}/></div></div>
    </aside>
    <main>
      <header><div className="crumb">Price reviews <span>/</span> <b>New review</b></div><div className="headright"><button className="iconbtn" aria-label="Help"><CircleHelp size={17}/></button><button className="iconbtn" aria-label="Notifications"><Bell size={17}/><i/></button><div className="avatar me">ML</div></div></header>
      <section className="content">
        <div className="eyebrow"><span className="eyedot"/>FICTIONAL SCENARIO <span className="slash">/</span> AS OF {preview ? dateLabel(preview.asOfDate).toUpperCase() : 'JUN 1, 2025'}</div>
        <div className="titleline"><div><h1>Review a price change</h1><p>See how a new price would affect your customers’ next invoices.</p></div><button className="button subtle" disabled title="Draft saving is coming in a later milestone"><Clock3 size={15}/> Save draft · upcoming</button></div>
        <div className="callout"><div className="callicon"><Sparkles size={17}/></div><div><b>A clear view before you make a decision.</b><p>Compare next-invoice estimates and spot customers who need a closer look.</p></div></div>
        <div className="sectionhead"><div className="step">01</div><div><h2>Proposed change</h2><p>Choose a new price for the existing plan.</p></div><span className="stepstate"><span/> Local preview</span></div>
        <div className="changebox">
          <div className="planblock"><div className="planicon"><Command size={18}/></div><div><b>Studio</b><small>Monthly subscription · USD</small></div><span className="pill">ACTIVE PLAN</span></div>
          <div className="pricechange"><div><label>CURRENT PRICE</label><strong>{money(preview?.currentUnitAmountCents ?? 2000)}<small> / seat / month</small></strong></div><div className="arrow">→</div><div className="newprice"><label htmlFor="proposed-price">PROPOSED PRICE</label><div className="priceinput"><span>$</span><input id="proposed-price" type="text" inputMode="decimal" value={priceText} aria-invalid={cents === null} aria-describedby={cents === null ? 'price-error' : undefined} onChange={event => setPriceText(event.target.value)}/><span className="per">/ seat / month</span></div></div><button className="button dark" disabled={cents === null} onClick={() => document.getElementById('cohort').scrollIntoView({ behavior: 'smooth' })}>Preview impact <ArrowDownRight size={15}/></button></div>
          {cents === null && <p id="price-error" className="field-error">Enter a valid proposed price to see the preview.</p>}
          <div className="changefoot"><ShieldCheck size={14}/> Next renewal only <span>·</span> No changes will be scheduled or applied</div>
        </div>
        <div className="sectionhead cohorthead" id="cohort"><div className="step">02</div><div><h2>Customer impact</h2><p>{preview ? `${rows.length} fictional subscriptions · ${totals.includedCount} estimated` : 'Fictional subscriptions · next invoice estimates'}</p></div></div>
        <div className="summary" aria-live="polite"><div className="sumcell"><label>SUBSCRIPTIONS IN COHORT</label><b>{preview ? rows.length : '—'} <small>subscriptions</small></b></div><div className="sumcell"><label>SIMULATED NEXT-INVOICE CHANGE</label><b className={totals?.deltaCents < 0 ? 'negative-text' : 'green'}>{signedMoney(totals?.deltaCents)}</b></div><div className="sumcell"><label>PRICE CHANGE</label><b>{percentChange ?? '—'} <small>per seat</small></b></div><div className="sumstatus"><div className={excluded ? 'statusicon attention' : 'statusicon'}>{excluded ? <CircleAlert size={14}/> : <Check size={14}/>}</div><div><b>{preview ? `${totals.includedCount} of ${rows.length} estimated` : error ? 'Preview unavailable' : 'Loading cohort'}</b><small>{excluded ? `${excluded} needs review` : 'Fictional demo data'}</small></div></div></div>
        <div className="tabletop"><div><b>Subscriptions</b><span className="count">{preview ? rows.length : '—'}</span></div></div>
        {loading && <div className="preview-state" role="status">Calculating simulated next-invoice estimates…</div>}
        {!loading && error && <div className="preview-state error" role="alert"><b>{cents === null ? 'Invalid proposed price' : 'Preview unavailable'}</b><p>{error}</p>{cents !== null && <button className="button subtle" onClick={() => setRetry(value => value + 1)}>Try again</button>}</div>}
        {preview && <>
          <div className="tablewrap"><table><thead><tr><th>CUSTOMER</th><th>PLAN & QUANTITY</th><th>NEXT INVOICE · CURRENT</th><th>NEXT INVOICE · PROPOSED</th><th>CHANGE</th></tr></thead><tbody>{rows.map(row => <tr key={row.customerId} className={row.status === 'unsupported' ? 'unsupported-row' : ''}><td><div className="cust"><div className={'avatar ' + row.input.color}>{row.input.initials}</div><div><b>{row.input.name}</b><small>{row.input.email}</small></div></div></td><td><div className="planname">Studio <span className="tag">{customerTag(row.input)}</span>{row.status === 'unsupported' && <span className="tag warning-tag">Needs review</span>}</div><small className="muted">{row.input.quantity} {row.input.quantity === 1 ? 'seat' : 'seats'} · Next invoice {dateLabel(row.input.nextInvoiceDate)}</small>{row.warnings.map(warning => <small key={warning.code} className={warning.severity === 'blocking' ? 'row-note blocking' : 'row-note'}>{warning.message}</small>)}</td><td className="amount">{money(row.currentAmountCents)}</td><td className="amount proposed">{money(row.proposedAmountCents)}</td><td>{row.deltaCents == null ? '—' : <span className={row.deltaCents < 0 ? 'delta negative' : 'delta'}>{row.deltaCents < 0 ? <ArrowDownRight size={13}/> : <ArrowUpRight size={13}/>}{signedMoney(row.deltaCents)}</span>}</td></tr>)}</tbody></table></div>
          <ul className="mobilecards" aria-label="Customer next-invoice impact">{rows.map(row => <li className="mobilecard" key={row.customerId}><div className="mobilecard-head"><div className={'avatar ' + row.input.color}>{row.input.initials}</div><div><b>{row.input.name}</b><small>{row.input.quantity} {row.input.quantity === 1 ? 'seat' : 'seats'} · {customerTag(row.input)} · Next invoice {dateLabel(row.input.nextInvoiceDate)}</small></div></div><dl className="mobilecard-amounts"><div><dt>Current</dt><dd>{money(row.currentAmountCents)}</dd></div><div><dt>Proposed</dt><dd>{money(row.proposedAmountCents)}</dd></div><div><dt>Change</dt><dd className={row.deltaCents < 0 ? 'negative-text' : ''}>{signedMoney(row.deltaCents)}</dd></div></dl>{row.warnings.map(warning => <p key={warning.code} className={warning.severity === 'blocking' ? 'mobile-warning blocking' : 'mobile-warning'}>{warning.message}</p>)}</li>)}</ul>
          {excluded > 0 && <div className="warning-banner" role="note"><CircleAlert size={16}/><div><b>{excluded} {excluded === 1 ? 'customer needs' : 'customers need'} a closer look</b><p>Unsupported subscriptions have no proposed amount and are excluded from the simulated cohort change.</p></div></div>}
          <div className="notice"><div className="noticeicon"><ShieldCheck size={15}/></div><div><b>Simulated preview · Stripe has not verified these amounts</b><p>{preview.assumptions.join(' ')}</p></div><span className="quiet">Next invoices only</span></div>
        </>}
        <div className="bottomrow"><span><span className="greendot"/> No billing changes are scheduled or applied</span><button className="button primary" disabled={!preview} onClick={() => document.getElementById('decision').scrollIntoView({ behavior: 'smooth' })}>Continue to decision <ArrowDownRight size={15}/></button></div>
        <StripeVerification preview={preview}/>
        <ReviewSection preview={preview} onRefreshPreview={() => setRetry(value => value + 1)}/>
        <footer>Ledgerly is a fictional demo and is not affiliated with Stripe. No billing changes are sent to Stripe.</footer>
      </section>
    </main>
  </div>;
}

createRoot(document.getElementById('root')).render(<App/>);
