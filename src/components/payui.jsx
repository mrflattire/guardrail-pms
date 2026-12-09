import { useApp } from '../store.jsx';
import { PLATFORM } from '../config.js';
import { UGX, tot, base, extra, garb, SCHED, detectNetwork } from '../lib/calc.js';
import { approve, decline } from '../lib/payflow.js';
import { Pill } from './ui.jsx';

export const Preview = () => <div className="info" style={{ margin: '0 0 .8rem' }}><b>Preview:</b> simulated, no money moves in this demo. In the live product, rent is paid to the landlord through a licensed payment partner and {PLATFORM.name} does not hold it.</div>;

export function OrderLines({ u }) {
  const { s } = useApp(), total = u.status === 'paid' ? u.paid : tot(u, s), x = extra(u, s);
  return <>
    <div className="tl"><span>Rent</span><span>{UGX(u.rent)}</span></div>
    <div className="tl"><span>Service charge</span><span>{UGX(u.svc)}</span></div>
    {garb(u) > 0 && <div className="tl"><span>Garbage collection</span><span>{UGX(garb(u))}</span></div>}
    {x !== 0 && <div className="tl"><span>Water & adjustments</span><span>{UGX(x)}</span></div>}
    <div className="tl" style={{ border: 0 }}><span><b>Total</b></span><span><b>{UGX(total)}</b></span></div>
  </>;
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
export { base };
