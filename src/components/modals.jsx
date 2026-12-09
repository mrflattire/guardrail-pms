import { useState } from 'react';
import { useApp } from '../store.jsx';
import { UGX, tot, water, occ, getU, reconcile, ratio, propOf, scUnits, curPf, garb } from '../lib/calc.js';
import { plan, settle, defPo, perFromDate, depositCap, dueDate, nextDueOf } from '../lib/rent.js';
import PropertyForm from './PropertyForm.jsx';
import { SCC, wid } from '../lib/data.js';
import { Qr, Stmt, Var, StatusBadge, Pill } from './ui.jsx';
import { DocHeader, PoweredBy, Msg } from './brand.jsx';
import { PLATFORM } from '../config.js';
import { receiptLink, inviteLink } from '../lib/brand.js';

export const MsgModal = ({ title, to, text }) => { const { s } = useApp(); return <><h3>{title}</h3><p className="lede">{to} · Sender ID {s.set.sid}</p><Msg text={text} /></>; };

export function ReceiptModal({ no }) {
  const { s, say, setModal } = useApp(); const r = s.rec.find(x => x.no === no); const c = s.set, b = s.brand;
  if (!r) return null;
  const first = (r.t || 'tenant').split(' ')[0], dep = r.kind === 'DEPOSIT', multi = !dep && r.covers && r.covers.length > 1, depRec = r.dno && s.rec.find(x => x.no === r.dno);
  return <>
    <div className="doc"><DocHeader />
      <div className="docb"><b>{dep ? 'SECURITY DEPOSIT RECEIPT' : 'OFFICIAL RENT RECEIPT'} {r.no}</b><br /><small>{dep ? 'Security deposit, capped at one month’s rent (Section 30(2), Landlord and Tenant Act, 2022)' : 'Section 24, Landlord and Tenant Act, 2022'}</small><hr />
        {propOf(s, r.unit).name}, Unit {r.unit} · {r.t}<br />{dep ? 'Held for: the tenancy deposit' : <>Period: {r.period}{multi && ' · advance rent'}</>}<br />{dep ? 'Deposit' : 'Amount'}: <b>{UGX(r.amt)}</b><br />Payment ref: {r.ref}{r.by && <><br />Paid by: <b>{r.by.name}</b> ({r.by.rel || 'sponsor'}) on behalf of {r.t}</>}
        {dep && <><br /><b>This is a security deposit, not rent.</b> It is held by {c.co} and returned under the tenancy agreement.</>}
        {multi && <table style={{ marginTop: '.5rem' }}><tbody>{r.lines.map(l => <tr key={l.per}><td>{l.per}</td><td>{l.kind === 'advance' ? 'Paid in advance' : 'This month’s order'}{l.renewal ? ' · renewal year' : ''}</td><td className="num">{UGX(l.amt)}</td></tr>)}
          {r.credit > 0 && <tr><td colSpan="2">Prepaid credit (taken off your next invoice)</td><td className="num">{UGX(r.credit)}</td></tr>}</tbody></table>}
        {!dep && !multi && r.credit > 0 && <><br />Prepaid credit: <b>{UGX(r.credit)}</b> (taken off your next invoice)</>}</div>
      <div className="docf">
        <div style={{ display: 'flex', gap: '1rem', alignItems: 'center' }}><Qr seed={r.no} /><div>Verify at<br /><b>{PLATFORM.domain}/r/{r.no}</b></div></div>
        <div className="issuer"><span className="badge b-g">✓ Issuer details on file</span> {b.name} · URA TIN {c.tin} · URSB {c.ursb}</div>
        <PoweredBy />
      </div></div>
    {depRec && <p className="hint">A separate <b>security deposit receipt</b> ({depRec.no}, {UGX(depRec.amt)}) was issued. The deposit is not rent. <button className="lnk" onClick={() => setModal(<ReceiptModal no={depRec.no} />)}>View deposit receipt</button></p>}
    {r.by ? <>
      <p className="lede" style={{ margin: '.6rem 0 .2rem' }}>Message sent to {r.by.name} (the payer)</p>
      <Msg text={`Dear ${r.by.name.split(' ')[0]}, your payment of ${UGX(r.amt)} for ${r.t} (Unit ${r.unit}${dep ? ', security deposit' : ''}) has been received. Official receipt: ${receiptLink(b, r.no)}`} />
      <p className="lede" style={{ margin: '.6rem 0 .2rem' }}>Message sent to the tenant</p>
      <Msg text={`Good news, ${first}! ${r.by.name} has paid ${UGX(r.amt)} for Unit ${r.unit} (${r.period}). Receipt: ${receiptLink(b, r.no)}`} />
    </> : <>
      <p className="lede" style={{ margin: '.6rem 0 .2rem' }}>Message sent to the tenant</p>
      <Msg text={dep ? `Dear ${first}, we received your security deposit of ${UGX(r.amt)} for Unit ${r.unit}. This is a deposit, not rent. Receipt: ${receiptLink(b, r.no)}` : `Dear ${first}, your ${r.period} rent receipt (${UGX(r.amt)} — Unit ${r.unit}) is verified. View QR Receipt: ${receiptLink(b, r.no)}`} />
    </>}
    <button className="btn" onClick={() => say('PDF downloaded (demo)')}>Download PDF</button>
  </>;
}

export function AgreementModal({ id }) {
  const { s, say } = useApp(); const u = getU(s, id);
  return <>
    <div className="cert"><b>STANDARD RESIDENTIAL TENANCY AGREEMENT</b><hr />
      Property: {propOf(s, u.id).name}, {u.id} ({u.ty})<br />Tenant: {u.t}{u.nin ? ' · NIN ' + u.nin : ''}<br />
      Rent: {UGX(u.rent)} / month + service charge {UGX(u.svc)}{garb(u) ? ' + garbage collection ' + UGX(garb(u)) : ''}<br />Term: {u.ds || '01 Dec 2026'} to {u.de || '30 Nov 2027'}<br />
      Billing: {u.bc || 'Monthly'} · Escalation: {u.es || '5% annual renewal'}<br />
      <small>Governed by the Landlord and Tenant Act, 2022. Signed: ________ / ________</small></div>
    <button className="btn" onClick={() => say('PDF downloaded (demo)')}>Download PDF</button>
  </>;
}

export function RenewModal({ id }) {
  const { s } = useApp(); const u = getU(s, id);
  return <MsgModal title="Renewal offer sent" to={'WhatsApp to ' + u.t} text={`Dear ${u.t.split(' ')[0]}, your lease for ${u.id} ends in ${u.lease} days. We would like to renew at ${UGX(u.rent * 1.05)} / month (5% annual escalation). Reply YES to accept.`} />;
}

export function UnitDrawer({ id }) {
  const { s, setModal } = useApp(); const u = getU(s, id); const hist = s.tix.filter(x => x.unit === u.id);
  return <>
    <h3>{u.id} · {u.ty}</h3>
    {u.t ? <p>{u.t} · {u.ph}<br />Lease expires in {u.lease} days <StatusBadge u={u} /></p>
      : <p>Vacant, ready to let.{s.role !== 'D' && <> <button className="btn sm" onClick={() => setModal(<AssignModal id={u.id} />)}>+ Assign Tenant</button></>}</p>}
    {u.t && <div data-testid="unit-rent">
      {(u.adv && u.adv.length > 0) && <div className="tl"><span>Rent paid through</span><span>{u.adv[u.adv.length - 1].per}</span></div>}
      <div className="tl"><span>Next rent due</span><span>{nextDueOf(u, s)}</span></div>
      {u.dep && <div className="tl"><span>Security deposit (held by landlord, not rent)</span><span>{UGX(u.dep.amt)} · {u.dep.status === 'paid' ? 'Paid' : 'Due'}</span></div>}
      {u.pc > 0 && <div className="tl"><span>Prepaid credit</span><span>{UGX(u.pc)}</span></div>}
      {u.rnw > 0 && <div className="tl"><span>Renewal-year months prepaid</span><span>{u.rnw}: confirm the renewal</span></div>}
    </div>}
    <p>NWSC sub-meter {wid(u)}: {u.prev} → {u.cur} m³ ({UGX(water(u, s))})<br />Yaka meter {u.yaka} · prepaid, tenant buys tokens (reference only)</p>
    <h3>Maintenance history</h3>
    {hist.length ? hist.map(x => <div key={x.id}>{x.title} · {x.st}{x.st === 'Resolved' ? ' · ' + UGX(x.cost) : ''}</div>) : <p className="lede">None</p>}
  </>;
}

export function AssignModal({ id, embedded = false }) {
  const { s, mut, setModal, say } = useApp(); const unit = getU(s, id);
  const [f, setF] = useState({ an: 'Ritah Nabukenya', ani: 'CM9201000XXXXX', ap: '+256 772 410 556', ae: 'Stanbic Bank, Kampala', ds: '2026-12-01', de: '2027-11-30', bc: 'Monthly', es: '5% annual renewal', rent: String(unit.rent), mm: '3', cm: '4', dep: '' });
  const set = k => e => setF({ ...f, [k]: e.target.value });
  const rent = +f.rent || 0, changed = rent !== unit.rent;
  // move-in bundle: advance rent (default 3 months, the Kampala standard) + a deposit capped at one month's rent
  const n = f.mm === 'custom' ? Math.max(1, Math.min(24, Math.round(+f.cm) || 1)) : +f.mm, depAmt = f.dep === '' ? rent : Math.round(+f.dep || 0);
  const hypo = { ...unit, rent, ds: f.ds, de: f.de, es: f.es, per: perFromDate(f.ds), fx: rent + unit.svc + garb(unit), status: 'due', t: f.an, adv: [], dep: depAmt > 0 ? { amt: depAmt, status: 'due' } : undefined };
  const pl = plan(hypo, s, { mode: 'months', months: n }), cap = depositCap(hypo);
  const go = () => {
    if (rent <= 0) return say('Enter the monthly rent');
    if (depAmt < 0 || depAmt > cap) return say('The deposit is capped at one month’s rent (' + UGX(cap) + ')');
    if (!pl.ok) return say(pl.err);
    const token = Math.random().toString(36).slice(2, 8).toUpperCase();
    mut(d => {
      const x = getU(d, id);
      Object.assign(x, { t: f.an, nin: f.ani, ph: f.ap, ds: f.ds, de: f.de, bc: f.bc, es: f.es, rent, status: 'due', due: 7, lease: 365, vac: 0, paid: 0, prev: x.cur, per: perFromDate(f.ds), fx: rent + x.svc + garb(x), mm: pl.n, mi: true });
      delete x.adv; delete x.pre; delete x.pc; delete x.rnw; delete x.proof; delete x.proofPo;
      if (depAmt > 0) x.dep = { amt: depAmt, status: 'due' }; else delete x.dep;
      d.invites.push({ token, unit: id, tenant: f.an, status: 'sent' });
    });
    setModal(<AssignedModal id={id} token={token} />);
  };
  return <>
    {!embedded && <><h3>Assign tenant · {id}</h3><p className="lede">{propOf(s, id).name} · {unit.ty}</p></>}
    <label>Full name</label><input value={f.an} onChange={set('an')} />
    <label>NIN / Passport</label><input value={f.ani} onChange={set('ani')} />
    <label>Phone / WhatsApp</label><input value={f.ap} onChange={set('ap')} />
    <label>Emergency contact / employer</label><input value={f.ae} onChange={set('ae')} />
    <label>Monthly rent (UGX)</label><input type="number" value={f.rent} onChange={set('rent')} />
    <p className="hint">{changed ? `Unit default is ${UGX(unit.rent)}. This tenant will be charged ${UGX(rent)}.` : 'Matches the unit default. Change it if this tenant pays a different amount.'}</p>
    <div className="tl"><span>Service charge</span><span>{UGX(unit.svc)}</span></div>
    {garb(unit) > 0 && <div className="tl"><span>Garbage collection</span><span>{UGX(garb(unit))}</span></div>}
    <div className="tl"><span><b>Each month</b> (rent + recurring charges)</span><span><b>{UGX(rent + unit.svc + garb(unit))}</b></span></div>
    <div className="split"><div><label>Lease start</label><input type="date" value={f.ds} onChange={set('ds')} /></div><div><label>Lease end</label><input type="date" value={f.de} onChange={set('de')} /></div></div>
    <label>Billing cycle</label><select value={f.bc} onChange={set('bc')}><option>Monthly</option><option>Quarterly</option><option>Bi-Annual</option></select>
    <label>Rent escalation</label><select value={f.es} onChange={set('es')}><option>5% annual renewal</option><option>None</option></select>
    <h3>Move-in payment</h3>
    <label>Advance rent</label>
    <div className="pills">{[['1', '1 month'], ['3', '3 months (standard)'], ['6', '6 months'], ['custom', 'Custom']].map(([k, l]) => <Pill key={k} on={f.mm === k} onClick={() => setF({ ...f, mm: k })}>{l}</Pill>)}</div>
    {f.mm === 'custom' && <input type="number" min="1" max="24" aria-label="Custom months" value={f.cm} onChange={set('cm')} />}
    <label>Security deposit (UGX) · paid to the landlord, capped at 1 month’s rent</label>
    <input type="number" aria-label="Security deposit" value={f.dep === '' ? String(rent) : f.dep} onChange={set('dep')} />
    {depAmt > cap && <p className="err">The deposit is capped at one month’s rent ({UGX(cap)}).</p>}
    {!pl.ok ? <p className="err">{pl.err}</p> : <div className="plan" data-testid="movein-summary">
      <div className="tl"><span>Advance rent · {pl.label}</span><span data-testid="movein-rent">{UGX(pl.rent)}</span></div>
      <div className="tl"><span>Security deposit · paid to the landlord, not rent</span><span data-testid="movein-dep">{UGX(pl.dep)}</span></div>
      <div className="tl" style={{ fontSize: '1rem' }}><span><b>Total due at move-in</b></span><span data-testid="movein-total"><b>{UGX(pl.total)}</b></span></div>
      <p className="hint">The next rent is due {dueDate(hypo, pl.nextDue)}. Water is billed monthly as used.</p>
    </div>}
    <p><button className="btn" onClick={go}>Assign & generate agreement</button></p>
  </>;
}

// Shown right after assigning: confirm what was set up, then share the invite so the tenant can pay.
export function AssignedModal({ id, token }) {
  const { s, mut, setModal, closeModal, say } = useApp(); const u = getU(s, id);
  const link = inviteLink(s.brand, token), first = u.t.split(' ')[0], mi = plan(u, s, defPo(u));
  const body = `Dear ${first}, ${s.brand.name} has set up your tenancy at ${propOf(s, id).name}, Unit ${u.id}. Rent is ${UGX(u.rent)} a month. Create your account and see how to pay here: ${link}`;
  const full = `[${s.brand.name}] ${body}`;
  const copy = () => { try { navigator.clipboard?.writeText(link); } catch { /* clipboard may be blocked */ } say('Invite link copied'); };
  const share = async () => { if (navigator.share) { try { await navigator.share({ title: s.brand.name, text: full, url: link }); return; } catch { /* cancelled */ } } copy(); };
  const wa = () => window.open('https://wa.me/' + String(u.ph).replace(/\D/g, '') + '?text=' + encodeURIComponent(full), '_blank', 'noopener');
  return <>
    <h3>✓ {u.t} assigned to {u.id}</h3>
    <div className="tl"><span>Monthly rent</span><span>{UGX(u.rent)}</span></div>
    <div className="tl"><span>Advance rent · {mi.label}</span><span>{UGX(mi.rent)}</span></div>
    {mi.dep > 0 && <div className="tl"><span>Security deposit · paid to you, not rent</span><span>{UGX(mi.dep)}</span></div>}
    <div className="tl"><span><b>Total due at move-in</b></span><span data-testid="assigned-total"><b>{UGX(mi.total)}</b></span></div>
    <h3>Share with {first} so they can pay</h3>
    <p className="lede">They open the link, verify their phone number, and find their rent order with Mobile Money and bank options. Payment goes straight to you.</p>
    <div className="fld"><input readOnly value={link} aria-label="Invite link" /></div>
    <Msg text={body} />
    <div style={{ display: 'flex', gap: '.5rem', flexWrap: 'wrap', marginBottom: '.6rem' }}>
      <button className="btn" onClick={share}>Share</button>
      <button className="btn alt" onClick={wa}>WhatsApp</button>
      <button className="btn alt" onClick={copy}>Copy link</button>
    </div>
    <div style={{ display: 'flex', gap: '.5rem', flexWrap: 'wrap' }}>
      <button className="btn alt sm" onClick={() => setModal(<AgreementModal id={id} />)}>View tenancy agreement</button>
      <button className="btn alt sm" onClick={() => { mut(d => { d.role = 'T'; d.me = id; d.tab = 'pay'; }); closeModal(); }}>Open as tenant (demo)</button>
    </div>
  </>;
}

export function PayModal({ id }) {
  const { s, mut, setModal, say } = useApp(); const u = getU(s, id);
  const depDue = !!(u.dep && u.dep.status === 'due');
  const [ref, setRef] = useState(u.proofRef || 'Stanbic Ref #8821'), [m, setM] = useState(u.proofMethod || 'Stanbic Bank');
  const [lump, setLump] = useState(String(plan(u, s, u.proofPo || defPo(u)).total || '')), [incDep, setIncDep] = useState(depDue);
  const pl = plan(u, s, { mode: 'lump', lump, incDep });
  const go = () => {
    if (!pl.ok) return say(pl.err);
    const no = 'RV-' + (70001 + s.rec.length); mut(d => settle(d, id, { mode: 'lump', lump, incDep }, ref || 'CASH', no));
    setModal(<ReceiptModal no={no} />); say('Receipt sent to ' + u.t + ' via WhatsApp');
  };
  return <>
    <h3>{u.proof ? 'Review payment proof' : u.status === 'paid' ? 'Record advance payment' : 'Record payment'} · {u.id}</h3><p>{u.t} · {u.status === 'paid' ? 'paid up' : UGX(tot(u, s)) + ' due now'}</p>
    {u.proof && <p className="hint">The tenant uploaded proof: {u.proofMethod} · {u.proofRef}. Check it against your account or MoMo statement, then confirm.</p>}
    <label>Method</label><select value={m} onChange={e => setM(e.target.value)}>{['Stanbic Bank', 'Bank transfer', 'MTN MoMo', 'Airtel Money', 'Cash'].map(x => <option key={x}>{x}</option>)}</select>
    <label>External reference</label><input value={ref} onChange={e => setRef(e.target.value)} />
    <label>Amount received (UGX)</label><input type="number" aria-label="Amount received" value={lump} onChange={e => setLump(e.target.value)} />
    {depDue && <label className="chk" style={{ display: 'flex', gap: '.5rem', fontWeight: 400 }}><input type="checkbox" checked={incDep} onChange={e => setIncDep(e.target.checked)} /> Includes the security deposit ({UGX(u.dep.amt)})</label>}
    <p className="hint">One lump sum is allocated oldest first: deposit, what is due now, then whole months. Anything less than a month stays as prepaid credit.</p>
    {!pl.ok ? <p className="err" role="alert">{pl.err}</p> : <div className="plan" data-testid="alloc">
      {pl.dep > 0 && <div className="tl"><span>Security deposit (own receipt, not rent)</span><span>{UGX(pl.dep)}</span></div>}
      {pl.open && <div className="tl"><span>{pl.cur} · open order</span><span>{UGX(pl.curAmt)}</span></div>}
      {pl.rows.map(r => <div key={r.per} className="tl"><span>{r.per} · paid in advance{r.renewal ? ' (renewal year)' : ''}</span><span>{UGX(r.amt)}</span></div>)}
      {pl.credit > 0 && <div className="tl"><span>Prepaid credit (off the next invoice)</span><span>{UGX(pl.credit)}</span></div>}
      <div className="tl"><span><b>Total received</b></span><span><b>{UGX(pl.total)}</b></span></div>
      <p className="hint" data-testid="alloc-note">{pl.covered.length ? `Allocates across ${pl.label}. ` : ''}One consolidated rent receipt is issued{pl.dep > 0 ? ', plus a separate deposit receipt' : ''}. Next rent due {dueDate(u, pl.nextDue)}.</p>
    </div>}
    <p><button className="btn" disabled={!pl.ok} onClick={go}>{u.proof ? 'Confirm & Issue Official QR Receipt' : 'Issue Official QR Receipt'}</button></p>
  </>;
}

export function InvoiceModal() {
  const { s, closeModal, say } = useApp(); const x = occ(s)[0]; const c = s.set; const first = x.t.split(' ')[0];
  return <>
    <h3>Dec 2026 invoice run</h3><p className="lede">Preview for {x.id} · {x.t}</p>
    <div className="doc"><DocHeader />
      <div className="docb"><b>RENT INVOICE · DEC 2026</b><hr />Rent: {UGX(x.rent)}<br />Service charge (security): {UGX(x.svc)}<br />{garb(x) > 0 && <>Garbage collection: {UGX(garb(x))}<br /></>}Water: {UGX(water(x, s))}<hr />
        <b>Total: {UGX(tot(x, s))}</b><br /><small>Pay to {c.bank} · {c.an} · A/C {c.ac}{c.momo ? ' · MoMo ' + c.momo : ''}</small></div>
      <div className="docf"><PoweredBy /></div></div>
    <Msg text={`Dear ${first}, your Dec 2026 rent invoice (${UGX(tot(x, s))} — Unit ${x.id}) is due 01 Dec. Pay your landlord directly by bank, MoMo or cash, then send proof.`} />
    <button className="btn" onClick={() => { closeModal(); say('Invoices queued by WhatsApp/SMS for ' + occ(s).length + ' tenants'); }}>Send to {occ(s).length} tenants</button>
  </>;
}

export function DemandModal({ id }) {
  const { s, say } = useApp(); const u = getU(s, id);
  return <>
    <h3>Formal demand notice</h3>
    <div className="cert"><b>DEMAND NOTICE</b><hr />To: {u.t}, {u.id}, {propOf(s, u.id).name}<br />You are in arrears of <b>{UGX(tot(u, s))}</b> ({u.days} days). Please settle within 7 days to avoid further action under the Landlord and Tenant Act, 2022.</div>
    <button className="btn" onClick={() => say('PDF downloaded (demo)')}>Download PDF</button>
  </>;
}

export function ProofModal({ method = 'MTN MoMo', po }) {
  const { s, mut, closeModal, say } = useApp();
  const [m, setM] = useState(method), [ref, setRef] = useState('MOMO-9928174');
  const go = () => {
    if (!ref.trim()) return say('Enter the transaction reference');
    mut(d => { const x = getU(d, d.me); x.proof = true; x.proofRef = ref.trim(); x.proofMethod = m; if (po) x.proofPo = po; const inv = d.invites.find(i => i.unit === x.id); if (inv) inv.status = 'proof'; });
    closeModal(); say('Sent. ' + s.brand.name + ' will confirm it');
  };
  return <>
    <h3>Upload proof of payment</h3>
    <label>Method</label><select value={m} onChange={e => setM(e.target.value)}><option>MTN MoMo</option><option>Airtel Money</option><option>Bank transfer</option><option>Cash</option></select>
    <label>Transaction reference</label><input value={ref} onChange={e => setRef(e.target.value)} />
    <label>Screenshot</label><input type="file" />
    <p><button className="btn" onClick={go}>Submit for confirmation</button></p>
  </>;
}

export const EXP_CATS = ['Security','Cleaning','Garbage / KCCA rates','Generator Fuel','Common lighting','Lift & generator servicing','Shared water & landscaping','Repairs'];

export function LogExpenseModal() {
  const { mut, closeModal, say } = useApp();
  const [f, setF] = useState({ c: 'Security', a: '', n: '', r: true });
  const go = () => { const a = +f.a; if (!a) return say('Enter an amount'); mut(d => { d.exp.push({ pid: d.pf !== 'all' ? d.pf : d.props[0]?.id, d: 'Nov 2026', c: f.c, n: f.n || '-', amt: a, r: f.r, by: 'Owner' }); }); closeModal(); say('Expense logged. Annual cashflow updated'); };
  return <>
    <h3>Log building expense</h3>
    <label>Category</label><select value={f.c} onChange={e => setF({ ...f, c: e.target.value })}>{EXP_CATS.map(c => <option key={c}>{c}</option>)}</select>
    <label>Amount (UGX)</label><input type="number" value={f.a} onChange={e => setF({ ...f, a: e.target.value })} />
    <label>Description</label><input value={f.n} placeholder="e.g. Unit A4 plumbing repair" onChange={e => setF({ ...f, n: e.target.value })} />
    <label><input type="checkbox" checked={f.r} onChange={e => setF({ ...f, r: e.target.checked })} /> Receipt photo attached</label>
    <p><button className="btn" onClick={go}>Add to ledger</button></p>
  </>;
}

export function ExpensePhotoModal({ i }) {
  const { s } = useApp(); const e = s.exp[i];
  return <>
    <h3>{e.c} · {UGX(e.amt)}</h3><p className="lede">{e.n} · {e.d} · logged by {e.by}</p>
    <div style={{ aspectRatio: '4/3', borderRadius: 10, background: 'linear-gradient(135deg,#3a8bff,#bcd3ff)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '3rem' }}>🧾</div>
    <p className="lede">Receipt photo (demo placeholder)</p>
  </>;
}

export function FinModal() {
  const { s, say } = useApp();
  return <>
    <h3>Financial statements</h3><p className="lede">URA Fiscal Year: 1 Jul 2026 – 30 Jun 2027. Preview shows November 2026 · {s.props.find(p => p.id === curPf(s))?.name || 'All properties'}.</p>
    <Stmt s={s} />
    <div style={{ display: 'flex', gap: '.5rem', flexWrap: 'wrap', marginTop: '1rem' }}>
      {['PDF','Excel','CSV'].map((f, i) => <button key={f} className={'btn' + (i ? ' alt' : '')} onClick={() => say(f + ' statement downloaded (demo)')}>{f}</button>)}
    </div>
  </>;
}

export function WorkOrderModal({ id }) {
  const { s, mut, closeModal, say } = useApp(); const t = s.tix.find(x => x.id === id);
  const [v, setV] = useState('Kato Plumbing Works'); const [c, setC] = useState('85000');
  const go = () => { mut(d => Object.assign(d.tix.find(x => x.id === id), { vendor: v, cost: +c, st: 'Technician Assigned' })); closeModal(); say('Work order approved. Caretaker notified'); };
  return <>
    <h3>Work order #{t.id} · {t.unit}</h3><p>{t.title}</p>
    <label>Vendor</label><select value={v} onChange={e => setV(e.target.value)}><option>Kato Plumbing Works</option><option>Joel Electricals</option><option>Nakawa Handyman Services</option></select>
    <label>Estimated cost (UGX)</label><input type="number" value={c} onChange={e => setC(e.target.value)} />
    <p><button className="btn" onClick={go}>Approve Work Order</button></p>
  </>;
}

export function StatementsModal({ pid }) {
  const { s, mut, closeModal, say } = useApp(); const r = reconcile(s, pid), sc = s.sc[pid];
  const go = () => { mut(d => { const x = reconcile(d, pid); scUnits(d, pid).filter(u => u.t).forEach(u => { u.cr = Math.round(x.v * ratio(u, d)); }); d.sc[pid].issued = true; }); closeModal(); say('Statements issued. Credits applied to Dec 2026 invoices'); };
  return <>
    <h3>Year-end reconciliation statements</h3>
    <p className="lede">Projected to Jun 2027. {r.v >= 0 ? 'Surplus ' + UGX(r.v) + ' is credited' : 'Shortfall ' + UGX(-r.v) + ' is recovered'} pro-rata ({sc.meth === 'equal' ? 'equal per unit' : 'by floor area'}) on the next invoice. Vacant-unit shares stay with the owner.</p>
    <div className="scroll" style={{ maxHeight: 300, overflow: 'auto' }}><table>
      <thead><tr><th>Unit</th><th>Tenant</th><th className="num">Charged</th><th className="num">Spent</th><th className="num">Credit / top-up</th></tr></thead>
      <tbody>{scUnits(s, pid).filter(u => u.t).map(u => <tr key={u.id}><td>{u.id}</td><td>{u.t}</td><td className="num">{UGX(r.B * ratio(u, s))}</td><td className="num">{UGX(r.A * ratio(u, s))}</td><td className="num"><Var v={Math.round(r.v * ratio(u, s))} /></td></tr>)}</tbody>
    </table></div>
    <p><button className="btn" onClick={go}>Apply to next invoices</button></p>
  </>;
}

export function TenantScModal() {
  const { s } = useApp(); const u = getU(s, s.me), r = reconcile(s, u.pid), sc = s.sc[u.pid];
  return <>
    <h3>What your service charge funds</h3><p className="lede">Unit {u.id} · {UGX(u.svc)} / month</p>
    <h3>1. What it funds</h3>
    {SCC.map((n, i) => <div key={n} className="tl"><span>{n}</span><span>{UGX(u.svc * sc.b[i] / r.B)}</span></div>)}
    <h3>2. Billed separately</h3>
    <div className="tl"><span>NWSC water sub-meter ({u.prev} → {u.cur})</span><span>{UGX(water(u, s))}</span></div>
    <div className="tl"><span>Yaka power meter {u.yaka}</span><span>You buy tokens directly</span></div>
    <h3>3. Year-end reconciliation</h3>
    <div className="tl"><span>Budgeted</span><span>{UGX(r.B)}</span></div>
    <div className="tl"><span>Projected spend to year-end</span><span>{UGX(r.A)}</span></div>
    <div className="tl"><span>Your pro-rata {r.v >= 0 ? 'credit' : 'top-up'} (estimate)</span><span><Var v={Math.round(r.v * ratio(u, s))} /></span></div>
    <p className="hint">{sc.issued ? 'Statement issued and applied to your next invoice.' : 'The final statement is issued at year end.'}</p>
  </>;
}

export function InviteModal() {
  const { mut, closeModal, say } = useApp();
  const [f, setF] = useState({ n: 'Moses Kigozi', c: '+256 772 100 200', r: 'Site Caretaker' });
  const PM = { 'Site Caretaker': ['Restricted','b-a','Can log water meters and maintenance photos only. Cannot edit or delete rent receipts.'], Staff: ['Standard','b-a','Can manage tenants and billing. Cannot change settings.'], 'Diaspora Observer': ['Read-Only','b-n','Read-only audit log and photo view.'] };
  const go = () => { const p = PM[f.r]; mut(d => { d.set.staff.push({ n: f.n, r: f.r, b: p[0], c: p[1], p: p[2] }); }); closeModal(); say('Invite sent by WhatsApp'); };
  return <>
    <h3>Invite to your workspace</h3>
    <label>Full name</label><input value={f.n} onChange={e => setF({ ...f, n: e.target.value })} />
    <label>Email or phone</label><input value={f.c} onChange={e => setF({ ...f, c: e.target.value })} />
    <label>Role</label><select value={f.r} onChange={e => setF({ ...f, r: e.target.value })}>{Object.keys(PM).map(k => <option key={k}>{k}</option>)}</select>
    <p><button className="btn" onClick={go}>Send invite</button></p>
  </>;
}

export function CompareModal() {
  const { s } = useApp(); const n = s.units.length;
  return <>
    <h3>Plan comparison</h3>
    <div className="scroll"><table>
      <thead><tr><th></th><th>Freemium Starter</th><th>Pro Portfolio</th></tr></thead>
      <tbody>
        <tr><td>Units</td><td>1–5</td><td>6+</td></tr>
        <tr><td>Price</td><td>UGX 0 / mo</td><td>UGX 3,000 / unit / mo</td></tr>
        <tr><td>Your {n} units</td><td>{n > 5 ? 'Not eligible' : 'UGX 0'}</td><td>{UGX(n * 3000)} / mo</td></tr>
      </tbody>
    </table></div>
    <p className="lede">During the early-adopter pilot you pay UGX 0 on either plan.</p>
  </>;
}

export function AddPropertyModal() {
  const { closeModal } = useApp();
  return <><h3>Add property</h3><p className="lede">Bulk-create a whole building in one click. Its units appear as VACANT.</p><PropertyForm compact onDone={closeModal} /></>;
}

// Dashboard "+ Add tenant": same form as clicking an apartment, with a property and apartment picker on top
export function AddTenantModal() {
  const { s, setModal } = useApp();
  const vacant = s.units.filter(u => !u.t), pf = curPf(s);
  const [pid, setPid] = useState(s.props.some(p => p.id === pf) ? pf : s.props[0]?.id), [uid, setUid] = useState('');
  if (!s.props.length) return <><h3>Add tenant</h3><p className="lede">Add a property first, then you can place a tenant in one of its apartments.</p><button className="btn" onClick={() => setModal(<AddPropertyModal />)}>+ Add property</button></>;
  const list = vacant.filter(u => u.pid === pid), unit = list.find(u => u.id === uid) || list[0];
  return <>
    <h3>Add tenant</h3>
    {s.props.length > 1 && <><label>Property</label><select value={pid} onChange={e => { setPid(e.target.value); setUid(''); }}>{s.props.map(p => <option key={p.id} value={p.id}>{p.name} ({vacant.filter(u => u.pid === p.id).length} vacant)</option>)}</select></>}
    {unit ? <><label>Apartment</label><select value={unit.id} onChange={e => setUid(e.target.value)}>{list.map(u => <option key={u.id} value={u.id}>{u.id} · {u.ty} · {UGX(u.rent)}</option>)}</select><AssignModal key={unit.id} id={unit.id} embedded /></>
      : <p className="lede">No vacant apartments in this property. Pick another, or add a property.</p>}
  </>;
}
