import { useState } from 'react';
import { useApp } from '../store.jsx';
import { UGX, getU, propOf, schedWords, base } from '../lib/calc.js';
import { sponsorGo, sponsorNo, sponsorRetry, stopAuto } from '../lib/payflow.js';
import { detectNetwork, maskPhone } from '../lib/calc.js';
import { PLATFORM } from '../config.js';
import { plan, defPo } from '../lib/rent.js';
import { Preview, OrderLines, PhoneField, TelcoSim, MonthsPicker } from '../components/payui.jsx';
import { ReceiptModal } from '../components/modals.jsx';

// The guest payer's page: a payment summary and nothing else (no lease, no tickets, no history).
export default function Sponsor() {
  const { s, mut, say, setModal } = useApp(); const del = s.delegations[s.delegations.length - 1];
  const [phone, setPhone] = useState(del ? del.phone : ''), [ch, setCh] = useState(del ? detectNetwork(del.phone) : 'MTN MoMo');
  const [sent, setSent] = useState(false), [code, setCode] = useState(''), [wrong, setWrong] = useState(false), [po, setPo] = useState(() => (del && del.po) || { mode: 'months', months: 1, lump: '', renew: false });
  if (!del) return <div className="card"><h3>No payment link yet</h3><p className="lede">A tenant creates one from their rent order, under “Someone else pays”.</p></div>;
  const u = getU(s, del.unit), p = u.pay, c = s.set, recurring = del.scope === 'RECURRING';
  const mine = p && p.by && p.by.type === 'SPONSOR';
  const receipt = s.rec.filter(r => r.unit === u.id && r.by && r.kind !== 'DEPOSIT').pop(), pl = plan(u, s, po);
  const first = del.name.split(' ')[0];

  if (del.status === 'DECLINED') return <div className="card"><h3>You declined this request</h3><p className="lede">{u.t.split(' ')[0]} has been told. Nothing was charged.</p></div>;
  if (mine && p.status === 'WAITING') return <><div className="card"><span className="badge b-a">Waiting for your PIN</span><h3>Check your phone: {maskPhone(p.phone)}</h3><p>Approve <b>{UGX(p.amount)}</b> to {c.co} for {u.t}.</p></div><TelcoSim id={u.id} /></>;
  if (mine && p.status === 'FAILED') return <div className="card"><span className="badge b-r">Payment failed</span><p>The payment didn’t go through. Nothing was charged.</p><button className="btn" onClick={() => mut(d => sponsorRetry(d, del.token))}>Try again</button></div>;
  if (del.status === 'ACCEPTED' && u.status === 'paid') return <div className="card"><span className="badge b-g">✓ Paid</span><h3>Thank you, {first}</h3><p>You paid {UGX(receipt ? receipt.amt + (receipt.dep || 0) : u.paid)} to {c.co} for {u.t}{receipt && receipt.months > 1 ? ` (${receipt.period})` : ''}. An official receipt has been sent to you{u.t ? ` and ${u.t.split(' ')[0]} has been told` : ''}.</p>
    {receipt && <button className="btn" onClick={() => setModal(<ReceiptModal no={receipt.no} />)}>View receipt</button>}
    {u.auto && u.auto.by.type === 'SPONSOR' && <p><button className="btn alt sm" onClick={() => mut(d => stopAuto(d, u.id))}>Stop Auto-Rent</button></p>}</div>;

  return <>
    <h2>Pay rent for {u.t.split(' ')[0]}</h2>
    <Preview />
    <div className="card">
      <span className="badge b-g">✓ Verified recipient</span> <b>{c.co}</b>
      <div className="tl"><span>Property</span><span>{propOf(s, u.id).name} · Unit {u.id}</span></div>
      <div className="tl"><span>Tenant</span><span>{u.t}</span></div>
      <OrderLines u={u} />
      <MonthsPicker u={u} po={po} setPo={setPo} label={`How many months would you like to pay for ${u.t.split(' ')[0]}?`} />
      {recurring && <p className="hint">{u.t.split(' ')[0]} asked you to set up <b>Auto-Rent</b>: {UGX(pl.total)} now, then {UGX(base(u))} a month on {schedWords(del.sched, u)}, never more than {UGX(del.cap)}. Stop any time.</p>}
    </div>
    <div className="card">
      {!del.verified ? <>
        <h3 style={{ marginTop: 0 }}>First, confirm it’s you</h3>
        <PhoneField phone={phone} setPhone={setPhone} channel={ch} setChannel={setCh} label="Your mobile number (the payment prompt goes only here)" />
        {!sent && <p><button className="btn alt" onClick={() => setSent(true)}>Send verification code</button></p>}
        {sent && <><label>Verification code</label><input value={code} placeholder="4-digit code" inputMode="numeric" onChange={e => { setCode(e.target.value); setWrong(false); }} /><p className="hint">Demo code: 4821</p>
          <p><button className="btn" onClick={() => { if (code.trim() === '4821') mut(d => { d.delegations[d.delegations.length - 1].verified = true; }); else setWrong(true); }}>Verify</button></p>{wrong && <p className="err">That code doesn’t match.</p>}</>}
      </> : <>
        <span className="badge b-g">✓ Phone verified</span>
        <p><button className="btn" onClick={() => { if (!pl.ok) return say(pl.err); mut(d => sponsorGo(d, del.token, { phone, channel: ch, po })); say('Prompt sent to ' + maskPhone(phone)); }}>{recurring ? `Authorise Auto-Rent and pay ${UGX(pl.total)} now` : `Send payment prompt · ${UGX(pl.total)}`}</button></p>
        <p><button className="btn alt sm" onClick={() => mut(d => sponsorNo(d, del.token))}>I can’t pay this</button></p>
      </>}
      <p className="trust">You see only this payment summary. Your money goes to {c.co} through a licensed payment partner; {PLATFORM.name} does not hold it.</p>
    </div>
  </>;
}
