import { useApp } from '../store.jsx';
import { PLATFORM } from '../config.js';
import { UGX, tot, base, extra, garb, SCHED, detectNetwork, perOf } from '../lib/calc.js';
import { plan, dueDate, fixedAt, nextDueOf, monthRows, MAX_MONTHS } from '../lib/rent.js';
import { approve, decline } from '../lib/payflow.js';
import { Pill } from './ui.jsx';

export const Preview = () => <div className="info" style={{ margin: '0 0 .8rem' }}><b>Preview:</b> simulated, no money moves in this demo. In the live product, rent is paid to the landlord through a licensed payment partner and {PLATFORM.name} does not hold it.</div>;

export function OrderLines({ u }) {
  const { s } = useApp(), total = u.status === 'paid' ? u.paid : tot(u, s), x = extra(u, s), pp = <span className="badge b-g">Paid in advance</span>;
  return <>
    <div className="tl"><span>Rent</span><span>{u.pre ? pp : UGX(u.rent)}</span></div>
    <div className="tl"><span>Service charge</span><span>{u.pre ? pp : UGX(u.svc)}</span></div>
    {garb(u) > 0 && <div className="tl"><span>Garbage collection</span><span>{u.pre ? pp : UGX(garb(u))}</span></div>}
    {x !== 0 && <div className="tl"><span>{u.pre ? 'Water (billed monthly as used)' : 'Water & adjustments'}</span><span>{UGX(x)}</span></div>}
    <div className="tl" style={{ border: 0 }}><span><b>Total{u.pre ? ' due now' : ''}</b></span><span><b>{UGX(total)}</b></span></div>
    {u.dep && <div className="tl" data-testid="dep-line"><span>Security deposit · paid to your landlord (not rent)</span><span>{UGX(u.dep.amt)} · {u.dep.status === 'paid' ? 'Paid' : 'Due at move-in'}</span></div>}
  </>;
}

// Rent months at a glance: this month plus everything paid ahead
export function MonthsList({ u }) {
  const { s } = useApp(), rows = monthRows(u, s);
  return <>{rows.map(r => <div key={r.per} className="tl"><span>{r.per}</span><span><span className={`badge b-${r.cls}`}>{r.tag}</span></span></div>)}
    {u.pc > 0 && <p><span className="badge b-g">Prepaid credit: {UGX(u.pc)}</span> <small className="lede">taken off your next invoice</small></p>}</>;
}

// "How many months would you like to pay?": a stepper (or a lump sum) with a live preview of what it covers
export function MonthsPicker({ u, po, setPo, label = 'How many months would you like to pay?' }) {
  const { s } = useApp(), lump = po.mode === 'lump', pl = plan(u, s, po), set = patch => setPo({ ...po, ...patch });
  const n = pl.n || 1, atMax = !lump && n >= pl.maxMonths, first = pl.rows[0] ? pl.rows[0] : fixedAt(u, perOf(u, s));
  const bundle = pl.depDue && pl.dep > 0;
  return <div className="mp">
    <label>{label}</label>
    <div className="pills" style={{ alignItems: 'center' }}>
      {!lump && <><button className="btn alt sm" aria-label="Fewer months" disabled={n <= 1} onClick={() => set({ months: n - 1 })}>−</button>
        <b data-testid="months-n" style={{ minWidth: '6.5rem', textAlign: 'center' }}>{n} {n === 1 ? 'month' : 'months'}</b>
        <button className="btn alt sm" aria-label="More months" disabled={atMax} onClick={() => set({ months: n + 1 })}>+</button>
        {[1, 3, 6].filter(m => m <= pl.maxMonths).map(m => <Pill key={m} on={n === m} onClick={() => set({ months: m })}>{m}{m === 3 && u.mi ? ' (standard)' : ''}</Pill>)}</>}
      <Pill on={lump} onClick={() => set({ mode: lump ? 'months' : 'lump', lump: lump ? '' : String(pl.total || '') })}>Custom lump sum</Pill>
    </div>
    {lump && <><label>Amount (UGX)</label><input type="number" value={po.lump} aria-label="Lump sum amount" onChange={e => set({ lump: e.target.value })} />
      <p className="hint">It clears what is due now, then covers whole months. Anything less than a month stays as prepaid credit.</p></>}
    {!pl.ok ? <p className="err" role="alert">{pl.err}{pl.maxMonths < 1 && !po.renew && <> <button className="lnk" onClick={() => set({ renew: true })}>Preview the renewal year (+5%)</button></>}</p> : <div className="plan" data-testid="plan">
      <div className="tl"><span>Rent + service charge{garb(u) > 0 ? ' + garbage' : ''}, per month</span><span>{UGX(first.total)}</span></div>
      <div className="tl"><span>Months covered</span><span data-testid="plan-label">{pl.label}</span></div>
      {pl.open && pl.rows.length > 0 && <div className="tl"><span>This month’s order{u.pre ? ' (water only)' : ''}</span><span>{UGX(pl.curAmt)}</span></div>}
      {pl.rows.length > 0 && <div className="tl"><span>{pl.open ? 'Paid in advance' : 'Months paid in advance'} ({pl.rows.length})</span><span>{UGX(pl.rows.reduce((a, r) => a + r.amt, 0))}</span></div>}
      {pl.dep > 0 && <div className="tl"><span><b>Security deposit</b> · paid to your landlord, not rent</span><span>{UGX(pl.dep)}</span></div>}
      {pl.credit > 0 && <div className="tl"><span>Prepaid credit (taken off your next invoice)</span><span>{UGX(pl.credit)}</span></div>}
      <div className="tl" style={{ fontSize: '1rem' }}><span><b>{bundle ? 'Total due at move-in' : 'Total to pay'}</b></span><span data-testid="plan-total"><b>{UGX(pl.total)}</b></span></div>
      <div className="tl"><span>New next rent due date</span><span>{dueDate(u, pl.nextDue)}</span></div>
      <p className="hint">Variable NWSC water is still billed monthly as used. Rent reminders pause for the months you have paid.</p>
      {pl.renewN > 0 && <p className="info" style={{ margin: '.4rem 0' }}><b>Renewal year (preview).</b> {pl.renewN} month{pl.renewN > 1 ? 's' : ''} fall after your lease ends and use the Year 2 price (+5%). Your landlord confirms the renewal first (60 days’ notice, Section 21).</p>}
      {atMax && !lump && pl.maxMonths < MAX_MONTHS && !po.renew && <p className="hint">Your lease ends {u.de ? u.de : '30 Nov 2027'}, so this is the most you can pay now. <button className="lnk" onClick={() => set({ renew: true })}>Preview the renewal year (+5%)</button></p>}
      {po.renew && <p className="hint">Showing the renewal year. <button className="lnk" onClick={() => set({ renew: false, months: Math.min(n, plan(u, s, { ...po, renew: false }).maxMonths) })}>Hide it</button></p>}
    </div>}
  </div>;
}

export function PhoneField({ phone, setPhone, channel, setChannel, label = 'Mobile money number' }) {
  return <>
    <label>{label}</label>
    <input value={phone} inputMode="tel" onChange={e => { setPhone(e.target.value); setChannel(detectNetwork(e.target.value)); }} />
    <label>Network</label>
    <select value={channel} onChange={e => setChannel(e.target.value)}><option>MTN MoMo</option><option>Airtel Money</option></select>
  </>;
}

// "On my due date / last day of the month / a day I choose"
export function SchedulePicker({ sch, setSch }) {
  return <>
    <div className="pills">{SCHED.map(([k, l]) => <Pill key={k} on={sch.kind === k} onClick={() => setSch({ ...sch, kind: k })}>{l}</Pill>)}</div>
    {sch.kind === 'day' && <div style={{ maxWidth: 160 }}><label>Day of the month (1–28)</label><input type="number" min="1" max="28" value={sch.day} onChange={e => setSch({ ...sch, day: e.target.value })} /></div>}
  </>;
}

// Stand-in for the telco / payment partner webhook. Demo only.
export function TelcoSim({ id, auto = false }) {
  const { mut, say } = useApp();
  return <div className="demo-sim"><b>Demo only: simulate the telco</b>
    <div className="row">
      <button className="btn sm" onClick={() => { mut(d => approve(d, id)); say('PIN approved. Payment received (simulated)'); }}>{auto ? 'Debit succeeds' : 'Approve PIN'}</button>
      <button className="btn alt sm" onClick={() => mut(d => decline(d, id, 'INSUFFICIENT_FUNDS'))}>Insufficient funds</button>
      <button className="btn alt sm" onClick={() => mut(d => decline(d, id, 'DECLINED'))}>PIN declined</button>
    </div></div>;
}

// Share / WhatsApp / Copy for a link
export function ShareBox({ link, text, phone }) {
  const { say } = useApp();
  const copy = () => { try { navigator.clipboard?.writeText(link); } catch { /* blocked */ } say('Link copied'); };
  const share = async () => { if (navigator.share) { try { await navigator.share({ text, url: link }); return; } catch { /* cancelled */ } } copy(); };
  const wa = () => window.open('https://wa.me/' + String(phone || '').replace(/\D/g, '') + '?text=' + encodeURIComponent(text), '_blank', 'noopener');
  return <>
    <div className="fld"><input readOnly value={link} aria-label="Payment link" /></div>
    <div style={{ display: 'flex', gap: '.5rem', flexWrap: 'wrap', margin: '.6rem 0' }}>
      <button className="btn" onClick={share}>Share</button><button className="btn alt" onClick={wa}>WhatsApp</button><button className="btn alt" onClick={copy}>Copy link</button>
    </div>
  </>;
}
export { base, nextDueOf };
