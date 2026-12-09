import { useState } from 'react';
import { useApp } from '../store.jsx';
import { UGX, water, occ, getU } from '../lib/calc.js';
import { wid } from '../lib/data.js';

// Caretaker enters this month's NWSC sub-meter readings; the charge lands on the Dec invoice.
export default function MeterTable({ pid }) {
  const { s, mut, say } = useApp();
  const [vals, setVals] = useState({});
  const save = () => {
    mut(d => { Object.entries(vals).forEach(([id, x]) => { const m = getU(d, id), v = +x; if (x !== '' && v >= m.prev) m.cur = v; }); });
    setVals({}); say('Readings saved. Water is added to the Dec 2026 invoices.');
  };
  return (
    <div className="card">
      <label>Water tariff (UGX / m³)</label>
      <input type="number" value={s.tariff} style={{ maxWidth: 160 }} onChange={e => mut(d => { d.tariff = +e.target.value || 0; })} />
      <div className="scroll"><table>
        <thead><tr><th>Unit</th><th>Tenant</th><th>NWSC water sub-meter</th><th>Previous</th><th>Current</th><th className="num">Used → charge (Dec invoice)</th></tr></thead>
        <tbody>{occ(s).filter(u => !pid || u.pid === pid).map(u => (
          <tr key={u.id}><td>{u.id}</td><td>{u.t}</td><td>{wid(u)}</td><td>{u.prev}</td>
            <td><input type="number" style={{ width: 90 }} value={vals[u.id] ?? u.cur} onChange={e => setVals({ ...vals, [u.id]: e.target.value })} /></td>
            <td className="num">{u.cur - u.prev} m³ → {UGX(water(u, s))}</td></tr>))}
        </tbody>
      </table></div>
      <p><button className="btn" onClick={save}>Save readings & add water to invoices</button></p>
    </div>
  );
}
