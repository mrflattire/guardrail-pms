import { useApp } from '../store.jsx';
import { stats, dtl, curPf, unitsIn } from '../lib/calc.js';
import { Empty } from '../components/ui.jsx';
import PropertyPicker from '../components/PropertyPicker.jsx';
import { UnitDrawer, RenewModal, AddPropertyModal, AddTenantModal, PayModal } from '../components/modals.jsx';

const FILTERS = [['all', 'All', 'all'], ['paid', 'Paid', 'b-g'], ['due', 'Due soon', 'b-a'], ['overdue', 'Overdue', 'b-r'], ['vacant', 'Vacant', 'b-n']];

export default function Dashboard() {
  const { s, mut, setModal } = useApp();
  const ro = s.role === 'D';
  const addBtn = !ro && <div style={{ display: 'flex', gap: '.5rem', flexWrap: 'wrap' }}><button className="btn alt sm" onClick={() => setModal(<AddTenantModal />)}>+ Add tenant</button><button className="btn gold sm" onClick={() => setModal(<AddPropertyModal />)}>+ Add property</button></div>;
  if (!s.gen) return <><Empty />{addBtn}</>;

  const pf = curPf(s), prop = s.props.find(p => p.id === pf), scope = unitsIn(s, pf);
  const x = stats(s, pf), v = scope.filter(u => !u.t), ex = scope.filter(u => u.t && u.lease <= 60);
  const proofs = scope.filter(u => u.proof && u.status !== 'paid'), payIssues = scope.filter(u => u.pay && (u.pay.status === 'FAILED' || u.pay.status === 'RETRY')), autoN = scope.filter(u => u.auto).length;
  const shown = scope.filter(u => s.gf === 'all' || u.status === s.gf);
  const urgent = x.tk.filter(t => t.pri === 'Urgent').length;

  return <>
    <div className="dhead">
      <div><h2 style={{ margin: 0 }}>{ro ? 'Portfolio overview' : 'Executive dashboard'}</h2>
        <p className="lede" style={{ margin: '.2rem 0 0' }}>{prop ? `${prop.name}${prop.loc ? ' · ' + prop.loc : ''}` : s.props.length > 1 ? `All ${s.props.length} properties` : s.props[0]?.name}</p></div>
      {addBtn}
    </div>
    <PropertyPicker />
    <div className="grid" style={{ marginTop: '.8rem' }}>
      <div className="card kpi"><span>Occupancy</span><b>{x.n ? (x.o / x.n * 100).toFixed(1) : '0.0'}%</b><span>{x.o} occupied / {x.n - x.o} vacant · avg vacancy {v.length ? Math.round(v.reduce((a, u) => a + u.vac, 0) / v.length) : 0} days</span></div>
      <div className="card kpi"><span>Collected this month</span><b>UGX {x.col.toLocaleString('en-US')}</b><span>UGX {x.billed.toLocaleString('en-US')} billed · {x.billed ? (x.col / x.billed * 100).toFixed(1) : 0}% · UGX {x.out.toLocaleString('en-US')} outstanding</span>{x.adv > 0 && <span data-testid="kpi-adv">+ UGX {x.adv.toLocaleString('en-US')} advance received for later months ({x.advN} unit-months)</span>}{x.pcr > 0 && <span>UGX {x.pcr.toLocaleString('en-US')} prepaid credit held</span>}</div>
      <div className="card kpi"><span>Net operating income</span><b>UGX {x.noi.toLocaleString('en-US')}</b><span>after OpEx of UGX {x.ox.toLocaleString('en-US')}</span></div>
      <div className="card kpi"><span>Open maintenance tickets</span><b>{x.tk.length} active</b><span>{urgent} urgent · {x.tk.length - urgent} routine</span></div>
    </div>
    {autoN > 0 && <p className="lede" style={{ margin: '.4rem 0 0' }}>Auto-Rent: {autoN} of {x.o} tenants</p>}
    {!ro && payIssues.map(u => <div key={u.id} className="alert"><span>{u.id} ({u.t}): {u.pay.status === 'RETRY' ? 'Auto-Rent debit failed, retry scheduled' : u.pay.reason === 'OVER_CAP' ? 'this month is above the Auto-Rent limit' : 'payment failed'}.</span><button className="btn sm" onClick={() => setModal(<PayModal id={u.id} />)}>Record payment</button></div>)}
    {!ro && proofs.map(u => <div key={u.id} className="alert"><span>{u.id} ({u.t}) uploaded rent payment proof{u.proofRef ? ` (${u.proofRef})` : ''}.</span><button className="btn sm" onClick={() => setModal(<PayModal id={u.id} />)}>Review & confirm</button></div>)}
    {!ro && scope.filter(u => u.rnw > 0).map(u => <div key={u.id} className="alert"><span>{u.id} ({u.t}) prepaid {u.rnw} renewal-year month{u.rnw > 1 ? 's' : ''}. Confirm the renewal (60 days’ notice, Section 21).</span><button className="btn sm" onClick={() => setModal(<RenewModal id={u.id} />)}>Send Renewal Offer</button></div>)}
    {ex.map(u => <div key={u.id} className="alert"><span>{u.id} ({u.t}) lease expires in {u.lease} days</span>{!ro && <button className="btn sm" onClick={() => setModal(<RenewModal id={u.id} />)}>Send Renewal Offer</button>}</div>)}
    <h3>Unit occupancy grid</h3>
    <p className="lede">Tap a status to filter the grid. Tap a unit for full details.</p>
    <div className="pills">
      {FILTERS.map(([k, l, c]) => <button key={k} className={`fp ${c === 'all' ? 'all' : 'badge ' + c}`} aria-pressed={s.gf === k} onClick={() => mut(d => { d.gf = k; })}>{l} ({k === 'all' ? scope.length : scope.filter(u => u.status === k).length})</button>)}
    </div>
    <div className="tiles">
      {shown.length ? shown.map(u => <button key={u.id} className={`tile t-${u.status}`} onClick={() => setModal(<UnitDrawer id={u.id} />)}><b>{u.id}</b><small>{u.t ? u.t.split(' ')[0] : u.ty}</small><small>{dtl(u)}</small></button>) : <p className="lede">No units in this status.</p>}
    </div>
  </>;
}
