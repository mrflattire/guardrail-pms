import { useState } from 'react';
import { useApp } from '../store.jsx';
import { UGX, getU, curPf, inPf, unitsIn } from '../lib/calc.js';
import PropertyPicker from '../components/PropertyPicker.jsx';
import { Empty } from '../components/ui.jsx';
import { WorkOrderModal } from '../components/modals.jsx';

export function TicketTable({ role }) {
  const { s, mut, setModal, say } = useApp();
  const close = t => { mut(d => { d.tix.find(x => x.id === t.id).st = 'Resolved'; d.exp.push({ pid: d.units.find(x => x.id === t.unit)?.pid, d: 'Nov 2026', c: 'Repairs', n: 'Unit ' + t.unit + ': ' + t.title, amt: t.cost, r: true, by: 'Caretaker (Moses)' }); }); say('Closed. ' + UGX(t.cost) + ' logged to Unit ' + t.unit + ' history and OpEx'); };
  return (
    <div className="card scroll"><table>
      <thead><tr><th>#</th><th>Unit</th><th>Issue</th><th>Priority</th><th>Status</th><th>Vendor · Est.</th><th></th></tr></thead>
      <tbody>{s.tix.filter(t => role === 'T' ? t.unit === s.me : role === 'O' ? inPf(getU(s, t.unit)?.pid, curPf(s)) : true).map(t => (
        <tr key={t.id}><td>{t.id}</td><td>{t.unit}</td><td>{t.title}</td>
          <td><span className={`badge b-${t.pri === 'Urgent' ? 'r' : t.pri === 'Medium' ? 'a' : 'n'}`}>{t.pri}</span></td><td>{t.st}</td>
          <td>{t.vendor ? t.vendor + ' · ' + UGX(t.cost) : '-'}</td>
          <td>{role === 'O' && t.st === 'Submitted' && <button className="btn sm" onClick={() => setModal(<WorkOrderModal id={t.id} />)}>Assign & Approve</button>}
            {role === 'C' && t.st === 'Technician Assigned' && <button className="btn sm" onClick={() => close(t)}>Upload After Photo & Close</button>}
            {role === 'T' && t.st === 'Resolved' && (t.rate ? '★'.repeat(t.rate) : [1, 2, 3, 4, 5].map(n => <button key={n} className="btn alt sm" onClick={() => { mut(d => { d.tix.find(x => x.id === t.id).rate = n; }); say('Thanks for rating'); }}>{n}★</button>))}</td></tr>))}
      </tbody></table></div>
  );
}

export function TicketForm({ role }) {
  const { s, mut, say } = useApp();
  const [f, setF] = useState({ u: '', t: '', c: 'Plumbing', p: 'Low', ph: true });
  const list = role === 'O' ? unitsIn(s, curPf(s)) : s.units, unit = role === 'T' ? s.me : (list.some(u => u.id === f.u) ? f.u : list[0]?.id);
  const go = () => { if (!f.t) return say('Describe the issue'); mut(d => { d.tix.push({ id: d.tix.length + 1, unit, title: f.t, pri: f.p, st: 'Submitted', cat: f.c }); }); setF({ ...f, t: '' }); say('Ticket submitted'); };
  return (
    <div className="card"><h3 style={{ marginTop: 0 }}>{role === 'T' ? 'Report a maintenance issue' : 'Log an issue'}</h3>
      {role !== 'T' && <><label>Unit</label><select value={unit} onChange={e => setF({ ...f, u: e.target.value })}>{list.map(u => <option key={u.id}>{u.id}</option>)}</select></>}
      <label>What is wrong?</label><input placeholder="e.g. Leaking kitchen tap" value={f.t} onChange={e => setF({ ...f, t: e.target.value })} />
      <div className="split"><div><label>Category</label><select value={f.c} onChange={e => setF({ ...f, c: e.target.value })}><option>Plumbing</option><option>Electrical</option><option>Other</option></select></div>
        <div><label>Priority</label><select value={f.p} onChange={e => setF({ ...f, p: e.target.value })}><option>Low</option><option>Medium</option><option>Urgent</option></select></div></div>
      <label><input type="checkbox" checked={f.ph} onChange={e => setF({ ...f, ph: e.target.checked })} /> Photo attached</label>
      <p><button className="btn" onClick={go}>Submit ticket</button></p></div>
  );
}

export default function Maintenance() {
  const { s } = useApp();
  if (!s.gen) return <Empty />;
  return <><h2>Maintenance & work orders</h2><PropertyPicker /><TicketTable role="O" /><TicketForm role="O" /></>;
}
