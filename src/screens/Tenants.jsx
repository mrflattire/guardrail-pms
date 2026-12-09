import { useApp } from '../store.jsx';
import { curPf, unitsIn, UGX } from '../lib/calc.js';
import { Empty } from '../components/ui.jsx';
import PropertyPicker from '../components/PropertyPicker.jsx';
import { AssignModal, AgreementModal, RenewModal } from '../components/modals.jsx';

export default function Tenants() {
  const { s, mut, setModal, say } = useApp();
  if (!s.gen) return <Empty />;
  const us = unitsIn(s, curPf(s)), v = us.filter(u => !u.t);
  return <>
    <h2>Tenants & leases</h2>
    <PropertyPicker />
    {v.length > 0 && <div className="card"><h3 style={{ marginTop: 0 }}>Vacant, ready to let</h3>{v.map(u => <button key={u.id} className="btn sm" style={{ marginRight: 6 }} onClick={() => setModal(<AssignModal id={u.id} />)}>+ Assign Tenant · {u.id} ({u.ty})</button>)}</div>}
    <div className="card scroll"><table>
      <thead><tr><th>Unit</th><th>Tenant</th><th>Phone</th><th>Lease expiry</th><th>Actions</th></tr></thead>
      <tbody>{us.filter(u => u.t).map(u => (
        <tr key={u.id}><td>{u.id}</td><td>{u.t}{u.adv && u.adv.length > 0 && <><br /><small className="lede">Prepaid through {u.adv[u.adv.length - 1].per}</small></>}</td><td>{u.ph}</td>
          <td>{u.vn ? <><span className="badge b-r">Vacate notice logged</span>{((u.adv && u.adv.length > 0) || (u.dep && u.dep.status === 'paid')) && <small data-testid={'exit-' + u.id} className="lede" style={{ display: 'block' }}>{u.adv && u.adv.length > 0 ? `Prepaid through ${u.adv[u.adv.length - 1].per}: refund per lease. ` : ''}{u.dep && u.dep.status === 'paid' ? `Deposit ${UGX(u.dep.amt)} held: return per lease.` : ''}</small>}</> : <span className={`badge b-${u.lease <= 30 ? 'r' : u.lease <= 60 ? 'a' : 'n'}`}>{u.lease} days</span>}</td>
          <td><button className="btn alt sm" onClick={() => setModal(<AgreementModal id={u.id} />)}>Tenancy Agreement PDF</button>
            {u.lease <= 60 && !u.vn && <> <button className="btn sm" onClick={() => setModal(<RenewModal id={u.id} />)}>Send Renewal Offer</button> <button className="btn alt sm" onClick={() => { mut(d => { d.units.find(x => x.id === u.id).vn = true; }); say('Vacate notice logged for ' + u.id); }}>Log Vacate Notice</button></>}
          </td></tr>))}
      </tbody>
    </table></div>
  </>;
}
