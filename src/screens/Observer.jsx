import { useState } from 'react';
import { useApp } from '../store.jsx';
import { UGX, occ } from '../lib/calc.js';
import { Empty } from '../components/ui.jsx';

const ROOMS = [['🛋️', 'Living Room'], ['🍳', 'Kitchen'], ['🛏️', 'Bedroom'], ['🚿', 'Bathroom'], ['⚡', 'NWSC / Yaka meters']];

export function Gallery() {
  const { s } = useApp(); const o = occ(s); const [id, setId] = useState('');
  if (!s.gen) return <Empty />;
  const cur = id || o[0]?.id;
  return <>
    <h2>Remote inspection gallery</h2>
    <p className="lede">Check move-in and move-out condition from anywhere, without relying on hearsay.</p>
    <div className="card"><label>Unit</label>
      <select value={cur} onChange={e => setId(e.target.value)} style={{ maxWidth: 260 }}>{o.map(u => <option key={u.id} value={u.id}>{u.id} · {u.t}</option>)}</select>
      <p><span className="badge b-g">Baseline Locked & Agreed (01 Dec 2025)</span></p>
      {ROOMS.map(([ic, r]) => <div key={r} style={{ marginBottom: '.6rem' }}><b>{r}</b>
        <div className="split" style={{ marginTop: '.3rem' }}><div className="photo">{ic}<i>Move-in</i></div><div className="photo none">No move-out yet. Unit occupied.</div></div></div>)}</div>
    <div className="card"><h3 style={{ marginTop: 0 }}>Last exit inspection · Unit A7 (sample)</h3>
      {ROOMS.slice(0, 3).map(([ic, r]) => <div key={r} style={{ marginBottom: '.6rem' }}><b>{r}</b>
        <div className="split" style={{ marginTop: '.3rem' }}><div className="photo">{ic}<i>Move-in</i></div><div className="photo out">{ic}<i>Move-out</i></div></div></div>)}</div>
  </>;
}

export function AuditLog() {
  const { s } = useApp();
  if (!s.gen) return <Empty />;
  const items = [
    ...s.rec.slice(-6).reverse().map(r => r.kind === 'DEPOSIT' ? `Security deposit receipt ${r.no} issued · Unit ${r.unit} · ${UGX(r.amt)} (held by landlord, not rent)` : `QR receipt ${r.no} issued · Unit ${r.unit} · ${UGX(r.amt)}${r.months > 1 ? ' · ' + r.period : ''}`),
    ...s.tix.map(t => `Ticket #${t.id} · Unit ${t.unit} · ${t.title} · ${t.st}`),
    ...s.exp.slice(-4).map(e => `Expense logged · ${e.c} · ${UGX(e.amt)} · ${e.r ? 'receipt attached' : 'no receipt'} · ${e.by}`),
    ...s.hand.map(h => `${h.k} logged · ${h.n}`),
  ];
  return <>
    <h2>Activity audit log</h2>
    <p><span className="badge b-g">Read-Only Owner Audit Log: Caretakers Cannot Alter Records</span></p>
    <div className="card"><ul className="feed">{items.map((t, i) => <li key={i}>{t}</li>)}</ul></div>
  </>;
}
