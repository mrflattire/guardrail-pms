import { useState } from 'react';
import { useApp } from '../store.jsx';
import { Empty } from '../components/ui.jsx';
import MeterTable from '../components/MeterTable.jsx';
import { TicketTable, TicketForm } from './Maintenance.jsx';

export function Meters() {
  const { s } = useApp();
  if (!s.gen) return <Empty />;
  return <><h2>Meter readings</h2><p className="lede">Enter this month’s current water reading for each apartment sub-meter.</p><MeterTable /></>;
}

export function WorkOrders() {
  const { s } = useApp();
  if (!s.gen) return <Empty />;
  return <><h2>Work orders</h2><p className="lede">Close approved jobs by uploading the After photo.</p><TicketTable role="C" /><TicketForm role="C" /></>;
}

export function Handover() {
  const { s, mut } = useApp();
  const [f, setF] = useState({ k: 'Visitor', n: '' });
  return <>
    <h2>Visitors & handover log</h2>
    <div className="card">{s.hand.length ? s.hand.map((h, i) => <div key={i}>{h.d} · <b>{h.k}</b> · {h.n}</div>) : <span className="lede">No entries yet.</span>}</div>
    <div className="card">
      <select value={f.k} onChange={e => setF({ ...f, k: e.target.value })}><option>Visitor</option><option>Key handover</option><option>Unit handover</option></select>
      <label>Note</label><input placeholder="e.g. Plumber for A4, in 09:10" value={f.n} onChange={e => setF({ ...f, n: e.target.value })} />
      <p><button className="btn" onClick={() => { mut(d => { d.hand.unshift({ d: 'Now', k: f.k, n: f.n || '-' }); }); setF({ ...f, n: '' }); }}>Add entry</button></p>
    </div>
  </>;
}
