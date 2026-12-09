import { useApp } from '../store.jsx';
import { UGX, tot, water, getU, garb, base } from '../lib/calc.js';
import { Empty, StatusBadge, Var } from '../components/ui.jsx';
import { ProofModal, ReceiptModal, TenantScModal } from '../components/modals.jsx';
import { TicketTable, TicketForm } from './Maintenance.jsx';
import { MonthsList } from '../components/payui.jsx';
import { nextDueOf } from '../lib/rent.js';

export function Statement() {
  const { s, setModal } = useApp(); const u = getU(s, s.me);
  if (!u) return <Empty />;
  const mine = s.rec.filter(r => r.unit === u.id);
  return <>
    <h2>Hello, {u.t.split(' ')[0]} · Unit {u.id}</h2>
    <div className="card"><h3 style={{ marginTop: 0 }}>Current balance</h3>
      <b style={{ fontSize: '1.6rem' }}>{u.status === 'paid' ? 'UGX 0' : UGX(tot(u, s))}</b> <StatusBadge u={u} />
      {(u.adv && u.adv.length > 0) && <p><span className="badge b-g">PAID IN ADVANCE · next due {nextDueOf(u, s)}</span></p>}
      <div className="tl"><span>Rent</span><span>{u.pre ? 'Paid in advance' : UGX(u.rent)}</span></div>
      <div className="tl"><button className="lnk" onClick={() => setModal(<TenantScModal />)}>Service charge ›</button><span>{UGX(u.svc)}</span></div>
      {garb(u) > 0 && <div className="tl"><span>Garbage collection</span><span>{UGX(garb(u))}</span></div>}
      <div className="tl"><span>Water on this invoice</span><span>{UGX(tot(u, s) - base(u))}</span></div>
      <div className="tl"><span>Water used this month ({u.cur - u.prev} m³)</span><span>{UGX(water(u, s))} on Dec invoice</span></div>
      {u.cr ? <div className="tl"><span>Year-end service charge {u.cr >= 0 ? 'credit' : 'top-up'}</span><span><Var v={u.cr} /></span></div> : null}
      <p><button className="btn" onClick={() => setModal(<ProofModal />)}>Upload Proof of Payment</button></p></div>
    <h3>Rent months</h3>
    <div className="card" data-testid="rent-months"><MonthsList u={u} /></div>
    <h3>Receipts</h3>
    <div className="card">{mine.length ? mine.map(r => <div key={r.no} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', margin: '.3rem 0' }}>{r.kind === 'DEPOSIT' ? 'Security deposit (not rent)' : r.period} · {UGX(r.amt)}<button className="btn alt sm" onClick={() => setModal(<ReceiptModal no={r.no} />)}>QR receipt</button></div>) : 'None yet'}</div>
  </>;
}

export function ReportIssue() {
  const { s } = useApp();
  if (!getU(s, s.me)) return <Empty />;
  return <><h2>Report an issue</h2><TicketForm role="T" /><h3>My requests</h3><TicketTable role="T" /></>;
}

export function Notices() {
  const { s } = useApp();
  return <>
    <h2>Building notices & contacts</h2>
    {s.notes.map((n, i) => <div key={i} className="card"><b>{n.d}</b><br />{n.t}</div>)}
    <div className="card"><h3 style={{ marginTop: 0 }}>Emergency contacts</h3>Caretaker (Moses): +256 772 100 200<br />Security gate: +256 701 300 400<br />NWSC: 0800 100 200<br />UEDCL: 0800 285 285<p className="lede">Sample numbers. Verify before production.</p></div>
  </>;
}
