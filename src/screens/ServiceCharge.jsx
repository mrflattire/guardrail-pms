import { useState } from 'react';
import { useApp } from '../store.jsx';
import { UGX, water, scB, scAct, scShare, reconcile, scUnits, curPf } from '../lib/calc.js';
import { SCC, sqm } from '../lib/data.js';
import { Empty, Pill, Var } from '../components/ui.jsx';
import PropertyPicker from '../components/PropertyPicker.jsx';
import { StatementsModal } from '../components/modals.jsx';
import MeterTable from '../components/MeterTable.jsx';

// One budget per property: the picker chooses which property's budget you are editing.
export default function ServiceCharge() {
  const { s, mut, say, setModal } = useApp();
  const [fuel, setFuel] = useState({ l: '', c: '' });
  if (!s.gen || !s.props.length) return <Empty />;
  const pid = curPf(s, false), prop = s.props.find(p => p.id === pid), sc = s.sc[pid];
  const us = scUnits(s, pid), B = scB(s, pid), r = reconcile(s, pid), eq = sc.meth === 'equal', area = us.reduce((a, x) => a + sqm(x), 0);
  const edit = fn => mut(d => fn(d.sc[pid]));
  const logFuel = () => { const l = +fuel.l, c = +fuel.c; if (!l || !c) return say('Enter litres and cost'); mut(d => { d.fuel.push({ d: '24 Nov', l, c }); d.exp.push({ pid, d: 'Nov 2026', c: 'Generator Fuel', n: l + ' L diesel', amt: c, r: true, by: 'Owner' }); }); setFuel({ l: '', c: '' }); say('Fuel logged and added to OpEx'); };
  return <>
    <h2>Service charge & utilities</h2>
    <PropertyPicker allowAll={false} />
    <p className="lede">Budget for <b>{prop.name}</b>. Build the annual budget, split it fairly across units, and reconcile against real spend at year end.</p>

    <div className="card"><h3 style={{ marginTop: 0 }}>Annual service charge budget</h3>
      <div className="pills">{[['floor', 'Floor Area (sqm) Proportion'], ['equal', 'Equal Per-Unit Split']].map(([k, l]) => <Pill key={k} on={sc.meth === k} onClick={() => edit(c => { c.meth = k; })}>{l}</Pill>)}</div>
      <p className="hint">Floor area suits commercial plazas and arcades. Equal split suits residential apartments.</p>
      <div className="scroll"><table>
        <thead><tr><th>Category</th><th className="num">Annual budget (UGX)</th><th className="num">Monthly</th><th className="num">Share</th></tr></thead>
        <tbody>{SCC.map((n, i) => <tr key={n}><td>{i + 1}. {n}</td>
          <td className="num"><input type="number" style={{ width: 130, textAlign: 'right' }} value={sc.b[i]} onChange={e => edit(c => { c.b[i] = Math.max(0, +e.target.value || 0); })} /></td>
          <td className="num">{UGX(sc.b[i] / 12)}</td><td className="num">{B ? (sc.b[i] / B * 100).toFixed(1) : '0.0'}%</td></tr>)}
          <tr><td><b>Total service charge budget</b></td><td className="num"><b>{UGX(B)}</b></td><td className="num"><b>{UGX(B / 12)}</b></td><td className="num">100%</td></tr></tbody>
      </table></div></div>

    <div className="card"><h3 style={{ marginTop: 0 }}>Each unit’s monthly share</h3>
      <p className="hint">{eq ? `Equal per-unit split: ${UGX(B / 12 / us.length)} per unit per month.` : `Floor-area split: ${UGX(B / 12 / area)} per sqm per month, multiplied by each unit’s area.`} Yaka (prepaid power) is bought by tenants directly and is not part of the service charge.</p>
      <div className="scroll" style={{ maxHeight: 340, overflow: 'auto' }}><table>
        <thead><tr><th>Unit</th><th>Tenant</th><th className="num">Area (sqm)</th><th className="num">Budget share / mo</th><th className="num">Billed now / mo</th><th>Metered water (Dec invoice)</th></tr></thead>
        <tbody>{us.map(u => <tr key={u.id}><td>{u.id}</td><td>{u.t || <span className="badge b-n">Vacant</span>}</td><td className="num">{sqm(u)}</td><td className="num">{UGX(scShare(u, s))}</td><td className="num">{UGX(u.svc)}</td><td>{u.t ? `${u.cur - u.prev} m³ · ${UGX(water(u, s))}` : '-'}</td></tr>)}</tbody>
      </table></div>
      <p><button className="btn" onClick={() => { mut(d => { scUnits(d, pid).forEach(u => { u.svc = Math.round(scShare(u, d)); }); }); say('Service charge on every unit set to its budget share'); }}>Apply budget share to Dec 2026 invoices</button></p></div>

    <div className="card"><h3 style={{ marginTop: 0 }}>Year-end reconciliation: projected actual vs budget</h3>
      <p className="lede">Service charge & fiscal year: Jul 2026 – Jun 2027 (month 5 of 12). Actuals are verified spend in Billing & ledger, projected to year-end at the current run rate.</p>
      <div className="scroll"><table>
        <thead><tr><th>Category</th><th className="num">Budget</th><th className="num">Actual</th><th className="num">Variance</th><th></th></tr></thead>
        <tbody>{SCC.map((n, i) => { const a = scAct(i, s, pid), v = sc.b[i] - a; return (
          <tr key={n}><td>{n}</td><td className="num">{UGX(sc.b[i])}</td><td className="num">{UGX(a)}</td><td className="num">{i === 6 ? '-' : <Var v={v} />}</td>
            <td>{i === 6 ? <span className="badge b-n">Ring-fenced</span> : v >= 0 ? <span className="badge b-g">Under</span> : <span className="badge b-r">Over</span>}</td></tr>); })}</tbody>
      </table></div>
      <div className="tl"><span>Total service charge budgeted & collected</span><span>{UGX(r.B)}</span></div>
      <div className="tl"><span>Projected verified building spend (to Jun 2027)</span><span>{UGX(r.A)}</span></div>
      <div className="tl" style={{ border: 0 }}><span><b>Net variance</b></span><span>{r.v >= 0 ? '+' + UGX(r.v) + ' Surplus' : UGX(-r.v) + ' Shortfall'}</span></div>
      <p className="hint">Assumes invoices were issued at the budget rate for the full year.</p>
      {sc.issued && <p><span className="badge b-g">Statement issued · credits applied to Dec 2026 invoices</span></p>}
      <button className="btn" onClick={() => setModal(<StatementsModal pid={pid} />)}>Issue Year-End Reconciliation Statement & Apply Credit/Recovery</button></div>

    <h3>Individual metered utilities</h3><p className="lede">Billed separately to each tenant. The caretaker enters readings.</p>
    <MeterTable pid={pid} />

    <h3>Generator & common areas</h3>
    <div className="card">{s.fuel.map((f, i) => <div key={i}>{f.d} · {f.l} L · {UGX(f.c)}</div>)}
      <div className="split" style={{ marginTop: '.5rem' }}><input type="number" placeholder="Litres" value={fuel.l} onChange={e => setFuel({ ...fuel, l: e.target.value })} /><input type="number" placeholder="Cost (UGX)" value={fuel.c} onChange={e => setFuel({ ...fuel, c: e.target.value })} /></div>
      <p><button className="btn sm" onClick={logFuel}>Log generator fuel</button></p>
      <p className="lede">Common-area lighting meter: Yaka 0412 9001 · about 310 kWh / month</p></div>
  </>;
}
