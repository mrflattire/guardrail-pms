import { useState } from 'react';
import { useApp } from '../store.jsx';
import { UGX, curPf, inPf, expPid } from '../lib/calc.js';
import PropertyPicker from '../components/PropertyPicker.jsx';
import { Empty, Stmt } from '../components/ui.jsx';
import { EXP_CATS, FinModal } from '../components/modals.jsx';

export default function Reports() {
  const { s, mut, say, setModal } = useApp();
  const [f, setF] = useState({ c: 'Security', a: '', n: '', r: true });
  if (!s.gen) return <Empty />;
  const add = () => { const a = +f.a; if (!a) return say('Enter an amount'); mut(d => { d.exp.push({ pid: d.pf !== 'all' ? d.pf : d.props[0]?.id, d: 'Nov 2026', c: f.c, n: f.n || '-', amt: a, r: f.r, by: 'Owner' }); }); setF({ ...f, a: '', n: '' }); };
  return <>
    <h2>Expenses & owner reports</h2>
    <PropertyPicker />
    <div className="card scroll"><table>
      <thead><tr><th>Date</th><th>Category</th><th>Description</th><th className="num">Amount</th><th>Receipt</th><th>Logged by</th></tr></thead>
      <tbody>{s.exp.filter(e => inPf(expPid(s, e), curPf(s))).map((e, i) => <tr key={i}><td>{e.d}</td><td>{e.c}</td><td>{e.n}</td><td className="num">{UGX(e.amt)}</td><td>{e.r ? '📎 attached' : <span className="badge b-r">No receipt</span>}</td><td>{e.by}</td></tr>)}</tbody>
    </table></div>
    <div className="card"><h3 style={{ marginTop: 0 }}>Add expense</h3>
      <div className="split"><select value={f.c} onChange={e => setF({ ...f, c: e.target.value })}>{EXP_CATS.map(c => <option key={c}>{c}</option>)}</select><input type="number" placeholder="Amount (UGX)" value={f.a} onChange={e => setF({ ...f, a: e.target.value })} /></div>
      <label>Description</label><input value={f.n} onChange={e => setF({ ...f, n: e.target.value })} />
      <label><input type="checkbox" checked={f.r} onChange={e => setF({ ...f, r: e.target.checked })} /> Receipt photo attached</label>
      <p><button className="btn" onClick={add}>Add to ledger</button></p></div>
    <div className="card"><h3 style={{ marginTop: 0 }}>Monthly owner statement · Nov 2026</h3><Stmt s={s} />
      <p><button className="btn" onClick={() => setModal(<FinModal />)}>Export PDF</button> <button className="btn alt" onClick={() => say('Excel statement exported (demo)')}>Export Excel</button></p></div>
  </>;
}
