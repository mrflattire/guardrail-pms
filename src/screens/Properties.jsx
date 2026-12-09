import { useApp } from '../store.jsx';
import PropertyForm from '../components/PropertyForm.jsx';

export default function Properties() {
  const { s } = useApp();
  return <>
    <h2>Properties & units</h2>
    <p className="lede">Your portfolio. Add as many properties as you manage; each one’s units are created in one click.</p>
    {s.props.length > 0 && <div className="card scroll"><table>
      <thead><tr><th>Property</th><th>Type</th><th>Location</th><th className="num">Units</th><th className="num">Occupied</th></tr></thead>
      <tbody>{s.props.map(p => { const us = s.units.filter(u => u.pid === p.id); return <tr key={p.id}><td><b>{p.name}</b></td><td>{p.type}</td><td>{p.loc || '-'}</td><td className="num">{us.length}</td><td className="num">{us.filter(u => u.t).length}</td></tr>; })}</tbody>
    </table></div>}
    <h3>+ Add property</h3>
    <PropertyForm />
  </>;
}
