import { useState } from 'react';
import { useApp } from '../store.jsx';
import { PLATFORM } from '../config.js';
import { UGX, tot, base, getU, propOf, dtl, perOf, nextPer, schedWords, payDate, detectNetwork, maskPhone } from '../lib/calc.js';
import { plan, poAmt, defPo, dueDate, nextDueOf } from '../lib/rent.js';
import { sponsorLink } from '../lib/brand.js';
import { reqPush, reqMandate, reqSponsor, dueNow, retryNow, clearPay, rollMonth, stopAuto } from '../lib/payflow.js';
import { BrandMark, Msg } from '../components/brand.jsx';
import { Empty, StatusBadge, Pill } from '../components/ui.jsx';
import { Preview, OrderLines, PhoneField, SchedulePicker, TelcoSim, ShareBox, MonthsPicker, MonthsList } from '../components/payui.jsx';
import { ReceiptModal, ProofModal } from '../components/modals.jsx';

const Copy = ({ v }) => { const { say } = useApp(); return <button className="btn alt sm" style={{ marginLeft: 6 }} onClick={() => { try { navigator.clipboard?.writeText(v); } catch { /* blocked */ } say('Copied'); }}>Copy</button>; };
const REASON = { INSUFFICIENT_FUNDS: 'There wasn’t enough balance on the wallet.', DECLINED: 'The PIN was declined or the prompt timed out.', STALE: 'Your rent order changed while the prompt was open. Nothing was charged.' };

// Stage 1: the invite landing. Verify phone, accept terms, create the account.
function Welcome({ u, inv }) {
  const { s, mut } = useApp();
  const [sent, setSent] = useState(false), [code, setCode] = useState(''), [ok, setOk] = useState(false), [agree, setAgree] = useState(false);
  return <div className="card" style={{ maxWidth: 520, margin: '0 auto' }}>
    <div style={{ display: 'flex', gap: '.8rem', alignItems: 'center' }}><BrandMark brand={s.brand} size={48} /><div><b>{s.brand.name}</b><br /><small className="lede">has set up your tenancy</small></div></div>
    <h2 style={{ marginTop: '1rem' }}>Welcome, {u.t.split(' ')[0]}</h2>
    <div className="tl"><span>Property</span><span>{propOf(s, u.id).name}</span></div>
    <div className="tl"><span>Unit</span><span>{u.id} · {u.ty}</span></div>
    <div className="tl"><span>Monthly rent</span><span>{UGX(u.rent)}</span></div>
    <div className="tl"><span>Lease</span><span>{u.ds || '01 Dec 2026'} to {u.de || '30 Nov 2027'}</span></div>
    <div className="tl"><span><b>{u.dep ? `Move-in payment (${plan(u, s, defPo(u)).n} months + deposit)` : 'First payment'}</b></span><span><b>{UGX(poAmt(u, s, defPo(u)))}</b></span></div>
    <label>Your mobile number</label><input readOnly value={u.ph} />
    {!sent && <p><button className="btn alt" onClick={() => setSent(true)}>Send verification code</button></p>}
    {sent && !ok && <><label>Verification code</label><input value={code} placeholder="4-digit code" inputMode="numeric" onChange={e => setCode(e.target.value)} /><p className="hint">Demo code: 4821</p>
      <p><button className="btn alt" onClick={() => setOk(code.trim() === '4821')}>Verify</button></p>{code.length >= 4 && !ok && <p className="err">That code doesn’t match.</p>}</>}
    {ok && <p><span className="badge b-g">✓ Phone verified</span></p>}
    <label className="chk" style={{ display: 'flex', gap: '.5rem', fontWeight: 400 }}><input type="checkbox" checked={agree} onChange={e => setAgree(e.target.checked)} /> I agree to the Terms and Privacy Policy</label>
    <button className="obbtn" disabled={!(ok && agree)} onClick={() => mut(d => { d.invites.find(i => i.token === inv.token).status = 'joined'; })}>Create my account and see how to pay</button>
    <p className="hint c">You can complete your ID check later.</p>
  </div>;
}

// ---- the three ways to pay (simulated) ----
function PushForm({ u, po, setPo }) {
  const { s, mut, say } = useApp();
  const [phone, setPhone] = useState(u.ph), [ch, setCh] = useState(detectNetwork(u.ph)), [when, setWhen] = useState('now'), [sch, setSch] = useState({ kind: 'last', day: 25 });
  const date = payDate(sch, u, perOf(u, s)), pl = plan(u, s, po);
  const go = () => { if (!pl.ok) return say(pl.err); mut(d => reqPush(d, u.id, { phone, channel: ch, when: when === 'later' ? date : null, po })); say(when === 'now' ? 'Prompt sent to ' + maskPhone(phone) : 'Payment scheduled for ' + date); };
  return <>
    <p className="hint">One payment. You approve it with your PIN.</p>
    <MonthsPicker u={u} po={po} setPo={setPo} />
    <PhoneField phone={phone} setPhone={setPhone} channel={ch} setChannel={setCh} />
    <div className="pills" style={{ marginTop: '.8rem' }}><Pill on={when === 'now'} onClick={() => setWhen('now')}>Pay now</Pill><Pill on={when === 'later'} onClick={() => setWhen('later')}>Choose a date this month</Pill></div>
    {when === 'later' && <><SchedulePicker sch={sch} setSch={setSch} /><p className="hint">We’ll send the prompt on {date}.</p></>}
    <p><button className="btn" onClick={go}>{when === 'now' ? `Send payment prompt · ${UGX(pl.total)}` : 'Schedule my payment'}</button></p>
  </>;
}

function AutoForm({ u, po, setPo }) {
  const { s, mut, say } = useApp();
  const [phone, setPhone] = useState(u.ph), [ch, setCh] = useState(detectNetwork(u.ph)), [sch, setSch] = useState({ kind: 'start', day: 25 });
  const pl = plan(u, s, po), month = plan(u, s, { mode: 'months', months: 1, incDep: false }).total, [cap, setCap] = useState(Math.round(base(u) * 1.15 / 1000) * 1000);
  const go = () => { if (!pl.ok) return say(pl.err); if (+cap < month) return say('The limit must cover at least one month’s payment'); mut(d => reqMandate(d, u.id, { phone, channel: ch, cap: +cap, sched: sch, po })); say('Approval request sent to ' + maskPhone(phone)); };
  return <>
    <p className="hint">Authorise once: the first payment now (any number of months), then every month automatically after the months you have paid.</p>
    <MonthsPicker u={u} po={po} setPo={setPo} label="How many months should the first payment cover?" />
    <PhoneField phone={phone} setPhone={setPhone} channel={ch} setChannel={setCh} />
    <label>When should each month be debited?</label><SchedulePicker sch={sch} setSch={setSch} />
    <label>Never debit more than (UGX) in one month</label><input type="number" value={cap} onChange={e => setCap(e.target.value)} />
    <p className="hint">The limit applies to each regular monthly debit, not to the advance you pay today.</p>
    <div className="tl" style={{ marginTop: '.8rem' }}><span>Today (first payment)</span><span><b>{UGX(pl.total)}</b></span></div>
    <div className="tl"><span>Then each month, from {pl.ok ? dueDate(u, pl.nextDue) : '…'}</span><span><b>{UGX(base(u))}</b></span></div>
    <p className="hint">Each month is rent, service charge and garbage collection as separate lines. Water and any credit are added as their own lines. Debited on {schedWords(sch, u)}. You get a text 48 hours before each debit and can stop any time.</p>
    <p><button className="btn" onClick={go}>Authorise Auto-Rent and pay {UGX(pl.total)} now</button></p>
  </>;
}

function SponsorForm({ u, po, setPo }) {
  const { s, mut, say } = useApp();
  const [f, setF] = useState({ name: '', phone: '', rel: 'Relative', scope: 'SINGLE_ORDER' }), [sch, setSch] = useState({ kind: 'start', day: 25 }), [cap, setCap] = useState(Math.round(base(u) * 1.15 / 1000) * 1000);
  const go = () => {
    if (!f.name.trim() || !f.phone.trim()) return say('Enter the payer’s name and phone');
    const token = Math.random().toString(36).slice(2, 14);
    mut(d => reqSponsor(d, u.id, { token, unit: u.id, name: f.name.trim(), phone: f.phone.trim(), rel: f.rel, scope: f.scope, cap: +cap, sched: sch, po, status: 'PENDING', verified: false }));
    say('Payment link created for ' + f.name.trim());
  };
  return <>
    <p className="hint">A relative, employer or sponsor pays for you. They see only a payment summary, never your lease or messages.</p>
    <MonthsPicker u={u} po={po} setPo={setPo} label="How many months should they pay?" />
    <label>Their name</label><input value={f.name} placeholder="e.g. John Mukasa or Acme HR" onChange={e => setF({ ...f, name: e.target.value })} />
    <label>Their phone (WhatsApp)</label><input value={f.phone} placeholder="+256 …" onChange={e => setF({ ...f, phone: e.target.value })} />
    <label>Who are they?</label><select value={f.rel} onChange={e => setF({ ...f, rel: e.target.value })}><option>Relative</option><option>Employer</option><option>Sponsor abroad</option></select>
    <div className="pills" style={{ marginTop: '.8rem' }}><Pill on={f.scope === 'SINGLE_ORDER'} onClick={() => setF({ ...f, scope: 'SINGLE_ORDER' })}>This payment only</Pill><Pill on={f.scope === 'RECURRING'} onClick={() => setF({ ...f, scope: 'RECURRING' })}>Auto-Rent every month</Pill></div>
    {f.scope === 'RECURRING' && <><label>When should each month be debited?</label><SchedulePicker sch={sch} setSch={setSch} /><label>Never debit more than (UGX)</label><input type="number" value={cap} onChange={e => setCap(e.target.value)} /></>}
    <p><button className="btn" onClick={go}>Create payment link</button></p>
  </>;
}

function ManualPay({ u, po, setPo }) {
  const { s, setModal } = useApp(); const c = s.set, [method, setMethod] = useState('momo'), ref = 'RO-' + u.id.replace(/\W/g, '') + '-' + perOf(u, s).replace(' ', '').toUpperCase(), pl = plan(u, s, po), total = pl.total;
  return <>
    <p className="hint">Paid yourself by MoMo code, bank or cash? Pay the landlord directly, then upload the proof for them to confirm.</p>
    <MonthsPicker u={u} po={po} setPo={setPo} />
    <div className="pills">{[['momo', 'Mobile Money code'], ['bank', 'Bank transfer']].map(([k, l]) => <Pill key={k} on={method === k} onClick={() => setMethod(k)}>{l}</Pill>)}</div>
    {method === 'momo' ? <>
      <div className="tl"><span>Merchant code</span><span><b>{c.momo}</b><Copy v={String(c.momo).split(' ')[0]} /></span></div>
      <div className="tl"><span>Amount</span><span>{UGX(total)}</span></div>
      <div className="tl"><span>Reference to enter</span><span>{ref}<Copy v={ref} /></span></div>
    </> : <>
      <div className="tl"><span>Bank</span><span>{c.bank}</span></div><div className="tl"><span>Account name</span><span>{c.an}</span></div>
      <div className="tl"><span>Account number</span><span><b>{c.ac}</b><Copy v={c.ac} /></span></div><div className="tl"><span>Branch</span><span>{c.br}</span></div>
      <div className="tl"><span>Reference</span><span>{ref}<Copy v={ref} /></span></div>
    </>}
    <p><button className="btn" disabled={!pl.ok} onClick={() => setModal(<ProofModal po={po} method={method === 'momo' ? 'MTN MoMo' : 'Bank transfer'} />)}>I have paid {UGX(total)}</button></p>
  </>;
}

function Chooser({ u }) {
  const { s } = useApp(); const c = s.set, [tab, setTab] = useState('now'), first = u.t.split(' ')[0], [po, setPo] = useState(() => defPo(u));
  return <>
    <div className="card"><Preview /><h3 style={{ marginTop: 0 }}>How would you like to pay?</h3>
      <div className="pills">{[['now', 'Pay now'], ['auto', 'Auto-Rent'], ['other', 'Someone else pays'], ['manual', 'Pay another way']].map(([k, l]) => <Pill key={k} on={tab === k} onClick={() => setTab(k)}>{l}</Pill>)}</div>
      {tab === 'now' && <PushForm u={u} po={po} setPo={setPo} />}{tab === 'auto' && <AutoForm u={u} po={po} setPo={setPo} />}{tab === 'other' && <SponsorForm u={u} po={po} setPo={setPo} />}{tab === 'manual' && <ManualPay u={u} po={po} setPo={setPo} />}
      <p className="trust">{tab === 'manual' ? `Your money goes straight to ${c.co}.` : `Your rent is paid to ${c.co} through a licensed payment partner. ${PLATFORM.name} does not hold it.`}</p>
    </div>
    <p className="lede" style={{ marginBottom: '.2rem' }}>Your monthly reminder, sent on your lease day (the {ordDay(u)}), looks like this:</p>
    <Msg text={`Dear ${first}, your ${perOf(u, s)} rent order is ready: ${UGX(poAmt(u, s, defPo(u)))}. Choose when to pay: ${'https://' + s.brand.name.toLowerCase().replace(/[^a-z0-9]/g, '') + '.' + PLATFORM.domain}/pay`} />
  </>;
}
const ordDay = u => { const d = Math.min(28, (u.ds ? +String(u.ds).slice(8, 10) : 1) || 1); return d + (d % 10 === 1 && d !== 11 ? 'st' : d % 10 === 2 && d !== 12 ? 'nd' : d % 10 === 3 && d !== 13 ? 'rd' : 'th'); };

// What is happening with the current attempt
function PayState({ u }) {
  const { s, mut, say } = useApp(); const p = u.pay, c = s.set, link = p.token ? sponsorLink(s.brand, p.token) : '';
  const del = p.token && s.delegations.find(x => x.token === p.token);
  const cancel = () => mut(d => clearPay(d, u.id));
  if (p.status === 'WAITING') return <>
    <div className="card"><span className="badge b-a">Waiting for PIN approval</span>
      <h3>{p.by.type === 'SELF' ? 'Check your phone' : p.by.name + ' is approving on their phone'}: {maskPhone(p.phone)}</h3>
      <p>Approve <b>{UGX(p.amount)}</b> to {c.co}.{p.kind === 'mandate' ? ' This also switches on Auto-Rent: the first payment now, then every month.' : p.kind === 'auto' ? ' This is this month’s Auto-Rent debit.' : ''}</p>
      {p.kind !== 'auto' && <button className="btn alt sm" onClick={cancel}>Cancel</button>}</div>
    <TelcoSim id={u.id} auto={p.kind === 'auto'} /></>;
  if (p.status === 'SCHEDULED') return <>
    <div className="card"><span className="badge b-a">Scheduled</span><h3>We’ll send the prompt on {p.payDate}</h3><p>It will go to {maskPhone(p.phone)} for {UGX(p.amount)}. You approve it with your PIN.</p><button className="btn alt sm" onClick={cancel}>Cancel</button></div>
    <div className="demo-sim"><b>Demo only</b><div className="row"><button className="btn sm" onClick={() => mut(d => dueNow(d, u.id))}>Simulate: the pay date arrives</button></div></div></>;
  if (p.status === 'AWAITING_SPONSOR') return <>
    <div className="card"><span className="badge b-a">Waiting for {p.by.name}</span><h3>Send them this link</h3>
      <p className="hint">They’ll see only a payment summary: who is paid, for what, and how much.</p>
      <ShareBox link={link} phone={del?.phone} text={`[${s.brand.name}] Hi ${p.by.name}, please help settle my rent of ${UGX(p.amount)} for ${propOf(s, u.id).name}, Unit ${u.id}: ${link}`} />
      <button className="btn alt sm" onClick={cancel}>Cancel the link</button></div>
    <div className="demo-sim"><b>Demo only</b><div className="row"><button className="btn sm" onClick={() => mut(d => { d.role = 'S'; d.tab = 'sp'; })}>Open as sponsor</button></div></div></>;
  if (p.status === 'DECLINED') return <div className="card"><span className="badge b-r">Declined</span><h3>{p.by.name} couldn’t pay this time</h3><button className="btn" onClick={cancel}>Choose another way</button></div>;
  if (p.status === 'RETRY') return <>
    <div className="card"><span className="badge b-a">Retry scheduled</span><h3>This month’s Auto-Rent debit didn’t go through</h3><p>{REASON[p.reason]} We’ll try again in 24 hours (attempt {p.attempt} of 2). You can also pay now yourself.</p><button className="btn alt sm" onClick={cancel}>Pay another way</button></div>
    <div className="demo-sim"><b>Demo only</b><div className="row"><button className="btn sm" onClick={() => mut(d => retryNow(d, u.id))}>Simulate: the retry runs</button></div></div></>;
  return <div className="card"><span className="badge b-r">Payment failed</span><h3>{p.reason === 'OVER_CAP' ? 'Above your Auto-Rent limit' : 'The payment didn’t go through'}</h3>
    <p>{p.reason === 'OVER_CAP' ? `This month’s total ${UGX(p.amount)} is above your limit of ${UGX(p.cap || 0)}. Pay this month yourself, or raise your limit.` : (REASON[p.reason] || '') + ' Your rent is still due.'}</p><button className="btn" onClick={cancel}>Try again or choose another way</button></div>;
}

function AutoCard({ u }) {
  const { s, mut } = useApp(); const a = u.auto, per = perOf(u, s), nxt = nextPer(per), first = u.t.split(' ')[0], after = nextPer(u.adv && u.adv.length ? u.adv[u.adv.length - 1].per : per);
  return <div className="card"><span className="badge b-g">Auto-Rent is on</span>
    <p><b>{UGX(base(u))}</b> each month, debited on {schedWords(a.sched, u)}, never more than {UGX(a.cap)}. From {a.channel} {maskPhone(a.phone)}{a.by.type !== 'SELF' ? `, paid by ${a.by.name}` : ''}.</p>
    {u.adv && u.adv.length > 0 && <p className="hint" data-testid="auto-paused">Auto-Rent is paused while your months are paid in advance. The next debit is on {dueDate(u, after)}.</p>}
    <p className="lede" style={{ marginBottom: '.2rem' }}>The text you get 48 hours before each debit:</p>
    <Msg text={`Dear ${a.by.type === 'SELF' ? first : a.by.name.split(' ')[0]}, ${UGX(base(u))} will be debited from ${maskPhone(a.phone)} on ${payDate(a.sched, u, after)} for ${propOf(s, u.id).name}, Unit ${u.id}. You can stop Auto-Rent any time in your rent order.`} />
    <button className="btn alt sm" onClick={() => mut(d => stopAuto(d, u.id))}>Stop Auto-Rent</button>
    {u.status === 'paid' && <div className="demo-sim"><b>Demo only</b><div className="row"><button className="btn sm" onClick={() => mut(d => rollMonth(d, u.id))}>Fast-forward to next month ({nxt})</button></div></div>}
  </div>;
}

function Order({ u }) {
  const { s, setModal } = useApp(); const inv = s.invites.find(i => i.unit === u.id), per = perOf(u, s);
  const ref = inv && !u.per ? 'RO-' + inv.token : 'RO-' + u.id.replace(/\W/g, '') + '-' + per.replace(' ', '').toUpperCase();
  const receipt = s.rec.filter(r => r.unit === u.id && r.kind !== 'DEPOSIT').pop(), depRec = u.dep && u.dep.no && s.rec.find(r => r.no === u.dep.no);
  return <>
    <h2>My rent order</h2>
    <div className="card">
      <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '.5rem' }}><div><b>Order {ref}</b> · {per}<br /><small className="lede">{propOf(s, u.id).name} · Unit {u.id}</small></div><div><StatusBadge u={u} /> <small className="lede">{u.status === 'paid' ? '' : dtl(u)}</small></div></div>
      <OrderLines u={u} />
    </div>
    {u.status === 'paid' && <div className="card"><span className="badge b-g">✓ Paid and confirmed</span><p>{u.paidBy ? '' : 'Your landlord confirmed your payment. '}Your official QR receipt is ready.</p>{receipt && <button className="btn" onClick={() => setModal(<ReceiptModal no={receipt.no} />)}>View official QR receipt</button>}{depRec && <> <button className="btn alt" onClick={() => setModal(<ReceiptModal no={depRec.no} />)}>View deposit receipt</button></>}</div>}
    {(u.adv && u.adv.length > 0) && <div className="card"><span className="badge b-g">PAID IN ADVANCE · next due {nextDueOf(u, s)}</span><h3>Your rent months</h3><MonthsList u={u} /><p className="hint">Rent reminders and Auto-Rent debits are paused for the months you have paid. Water is still billed monthly.</p></div>}
    {u.auto && <AutoCard u={u} />}
    {u.proof && <div className="card"><span className="badge b-a">Awaiting confirmation</span><p>You sent proof ({u.proofMethod} · {u.proofRef}){u.proofPo && u.proofPo.mode !== 'lump' && u.proofPo.months > 1 ? ` for ${u.proofPo.months} months` : ''}. {s.brand.name} will confirm it and your QR receipt will appear here.</p></div>}
    {u.pay ? <PayState u={u} /> : !u.proof && (u.status !== 'paid' ? <Chooser u={u} /> : <PayAhead u={u} />)}
  </>;
}

// A tenant who is paid up can still pay any number of months ahead
function PayAhead({ u }) {
  const [open, setOpen] = useState(false);
  return open ? <Chooser u={u} /> : <div className="card"><h3 style={{ marginTop: 0 }}>Pay ahead</h3><p className="hint">Pay any number of months in advance, up to the end of your lease. Rent reminders pause for the months you pay.</p><button className="btn" onClick={() => setOpen(true)}>Pay more months in advance</button></div>;
}

export default function RentOrder() {
  const { s } = useApp(); const u = getU(s, s.me);
  if (!u || !u.t) return <Empty />;
  const inv = s.invites.find(i => i.unit === u.id && i.status === 'sent');
  return inv ? <Welcome u={u} inv={inv} /> : <Order u={u} />;
}
