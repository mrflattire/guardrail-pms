import { useApp } from '../store.jsx';
import { PLATFORM } from '../config.js';
import { portalHost } from '../lib/brand.js';
import { UGX, tot, cashFlow, curPf, inPf, unitsIn, expPid, garb, extra } from '../lib/calc.js';
import PropertyPicker from '../components/PropertyPicker.jsx';
import { Empty, StatusBadge, Pill, PayBadge } from '../components/ui.jsx';
import { ReceiptModal, PayModal, InvoiceModal, LogExpenseModal, ExpensePhotoModal, MsgModal, DemandModal, FinModal } from '../components/modals.jsx';

function Arrears({ ro, pf }) {
  const { s, setModal } = useApp(); const ar = unitsIn(s, pf).filter(u => u.t && u.status === 'overdue');
  const remind = u => setModal(<MsgModal title="WhatsApp reminder sent" to={'To ' + u.t + ' · ' + u.ph} text={`Hello ${u.t.split(' ')[0]}, a polite reminder that rent of ${UGX(tot(u, s))} for ${u.id} is ${u.days} days overdue. Kindly pay and send your proof. Thank you.`} />);
  return <>
    <h3>Aged arrears</h3>
    <div className="ar">{[['1–7 days', 1, 7], ['8–30 days', 8, 30], ['30+ days', 31, 999]].map(([l, a, b]) => {
      const list = ar.filter(u => u.days >= a && u.days <= b);
      return <div key={l} className="card"><b>{l}</b> · {list.length} tenant(s)
        {list.map(u => <div key={u.id} style={{ margin: '.5rem 0' }}>{u.id} {u.t} · {UGX(tot(u, s))}<br />
          {!ro && <><button className="btn sm" onClick={() => remind(u)}>Send Polite WhatsApp Reminder</button> <button className="btn alt sm" onClick={() => setModal(<DemandModal id={u.id} />)}>Issue Formal Demand Notice</button></>}</div>)}
      </div>;
    })}</div>
  </>;
}

function CashSidebar() {
  const { s, mut, setModal } = useApp(); const c = cashFlow(s), link = PLATFORM.domain.replace(/^/, 'app.') + '/audit/' + portalHost(s.brand).split('.')[0] + '-fy2627';
  const copy = () => { try { navigator.clipboard?.writeText(link); } catch { /* clipboard may be blocked */ } mut(d => { d.acc = 2; }); };
  return <>
    <div className="card"><h3 style={{ marginTop: 0 }}>Financial statements</h3><small className="hint">Financial year: 1 Jul 2026 – 30 Jun 2027</small>
      <p>Download a clean income and expense statement to share with your accountant or bank.</p>
      <button className="btn" onClick={() => setModal(<FinModal />)}>Generate financial statements</button></div>
    <div className="card" data-testid="cashflow"><h3 style={{ marginTop: 0 }}>Owner net cash-flow summary</h3>
      <p className="hint">Annualized 12-month view: {UGX(c.st.col)} / mo collected × 12{s.props.length > 1 ? ', across your whole portfolio' : ''}</p>
      <div className="tl"><span>Gross Rental Income (Annualized)</span><span data-testid="cf-gross">{UGX(c.G)}</span></div>
      <div className="tl"><span>Recorded Building Costs</span><span data-testid="cf-costs">{UGX(c.E)}</span></div>
      <div className="tl"><span><b>Net Operating Cash-Flow (NOI)</b></span><span className="ok" data-testid="cf-noi" style={{ fontWeight: 700, fontSize: '1.05rem' }}>{UGX(c.N)}</span></div>
      <div className="tl" style={{ border: 0 }}><span>Net Operating Margin</span><span data-testid="cf-margin">{c.margin === null ? '–' : c.margin.toFixed(1) + '%'}</span></div>
      {c.st.adv > 0 && <p className="hint" data-testid="adv-note">UGX {c.st.adv.toLocaleString('en-US')} was received in advance for later months ({c.st.advN} unit-months). It is shown separately and is not in this annualized view, which uses regular monthly rent.</p>}
      <p className="hint" data-testid="cf-privacy">Private owner ledger. {PLATFORM.name} does not calculate, file, or share your financial records with URA or any third party—export clean statements anytime for your own private accountant.</p></div>
    <div className="card"><h3 style={{ marginTop: 0 }}>Share with accountant</h3>
      <p>Give your external accountant or auditor a secure, read-only link to this fiscal year’s rent roll, expense receipts, and Section 24 audit log.</p>
      {s.acc ? <><div className="fld"><input readOnly value={link} /></div><p><button className="btn alt sm" onClick={copy}>{s.acc === 2 ? 'Copied ✓' : 'Copy link'}</button></p></>
        : <button className="btn" onClick={() => mut(d => { d.acc = 1; })}>Create read-only accountant link</button>}</div>
  </>;
}

export default function Billing() {
  const { s, mut, setModal } = useApp();
  if (!s.gen) return <Empty />;
  const ro = s.role === 'D', pf = curPf(s), q = s.bq.toLowerCase(), f = s.bf;
  const o = unitsIn(s, pf).filter(u => u.t).filter(u => !q || (u.id + ' ' + u.t + ' ' + s.rec.filter(r => r.unit === u.id).map(r => r.no + ' ' + r.ref).join(' ')).toLowerCase().includes(q));
  const xs = s.exp.map((e, i) => ({ e, i })).filter(x => inPf(expPid(s, x.e), pf)).filter(x => !q || (x.e.c + ' ' + x.e.n).toLowerCase().includes(q));
  const lastReceipt = id => s.rec.filter(r => r.unit === id && r.kind !== 'DEPOSIT').pop();
  return <>
    <h2>Billing & ledger</h2><p className="lede">{ro ? 'Read-only view of the owner’s ledger. Nothing here can be edited.' : 'Invoices and external payments are logged here. Money never moves through the software.'}</p>
    <PropertyPicker />
    <div className={'bw' + (ro ? ' ro' : '')}><div style={{ minWidth: 0 }}>
      {!ro && <div style={{ display: 'flex', gap: '.6rem', flexWrap: 'wrap', marginBottom: '.8rem' }}>
        <button className="btn" onClick={() => setModal(<InvoiceModal />)}>Run Dec 2026 Invoice Run</button>
        <button className="btn alt" onClick={() => setModal(<LogExpenseModal />)}>+ Log Building Expense</button>
      </div>}
      <div className="pills">{[['all', 'All Records'], ['inc', 'Rent & Utility Income'], ['exp', 'Building Costs']].map(([k, l]) => <Pill key={k} on={f === k} onClick={() => mut(d => { d.bf = k; })}>{l}</Pill>)}</div>
      <input placeholder="Search unit, tenant, or receipt ref..." value={s.bq} style={{ marginBottom: '.8rem' }} onChange={e => mut(d => { d.bq = e.target.value; })} />
      {f !== 'exp' && <>
        <h3 style={{ marginTop: 0 }}>Rent & utility income</h3>
        <div className="card scroll"><table>
          <thead><tr><th>Unit</th><th>Tenant</th><th className="num">Rent</th><th className="num">Service</th><th className="num">Garbage</th><th className="num">Water</th><th className="num">Total</th><th>Status</th><th></th></tr></thead>
          <tbody>{o.length ? o.map(u => { const t = u.status === 'paid' ? u.paid : tot(u, s); return (
            <tr key={u.id}><td>{u.id}</td><td>{u.t}</td><td className="num">{UGX(u.rent)}</td><td className="num">{UGX(u.svc)}</td><td className="num">{UGX(garb(u))}</td><td className="num">{UGX(extra(u, s))}</td><td className="num">{UGX(t)}</td>
              <td><StatusBadge u={u} /><PayBadge u={u} />{u.proof && <> <span className="badge b-a">Proof uploaded</span></>}</td>
              <td>{u.status === 'paid' ? <>{lastReceipt(u.id) && <button className="btn alt sm" onClick={() => setModal(<ReceiptModal no={lastReceipt(u.id).no} />)}>Receipt</button>}{!ro && <> <button className="btn alt sm" onClick={() => setModal(<PayModal id={u.id} />)}>Record advance</button></>}</> : ro ? null : <button className="btn sm" onClick={() => setModal(<PayModal id={u.id} />)}>Record Payment</button>}</td></tr>); }) : <tr><td colSpan="9">No matching records</td></tr>}
          </tbody></table></div></>}
      {f !== 'inc' && <>
        <h3>Building costs</h3>
        <div className="card scroll"><table>
          <thead><tr><th>Date</th><th>Category</th><th>Description</th><th className="num">Amount</th><th>Logged by</th><th></th></tr></thead>
          <tbody>{xs.length ? xs.map(({ e, i }) => <tr key={i}><td>{e.d}</td><td>{e.c}</td><td>{e.n}</td><td className="num">{UGX(e.amt)}</td><td>{e.by}</td><td style={{ whiteSpace: 'nowrap' }}>{e.r ? <button className="btn alt sm" onClick={() => setModal(<ExpensePhotoModal i={i} />)}>View Receipt</button> : <span className="badge b-r">No receipt</span>}</td></tr>) : <tr><td colSpan="6">No matching records</td></tr>}</tbody></table></div></>}
      <Arrears ro={ro} pf={pf} />
    </div>{!ro && <aside className="bs"><CashSidebar /></aside>}</div>
  </>;
}
