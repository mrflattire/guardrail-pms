import { useApp } from '../store.jsx';
import { curPf } from '../lib/calc.js';
import { Pill } from './ui.jsx';

// The shared property selector. Renders nothing until there are two or more properties.
// allowAll={false} is for screens that only make sense for one property at a time (e.g. the service-charge budget).
export default function PropertyPicker({ allowAll = true }) {
  const { s, mut } = useApp();
  if (s.props.length < 2) return null;
  const pf = curPf(s, allowAll);
  const items = [...(allowAll ? [{ id: 'all', name: 'All properties' }] : []), ...s.props];
  const count = id => (id === 'all' ? s.units : s.units.filter(u => u.pid === id)).length;
  const pick = id => mut(d => { d.pf = id; });
  return s.props.length <= 4
    ? <div className="pills" role="group" aria-label="Property">{items.map(p => <Pill key={p.id} on={pf === p.id} onClick={() => pick(p.id)}>{p.name} ({count(p.id)})</Pill>)}</div>
    : <select aria-label="Property" value={pf} style={{ maxWidth: 340, margin: '.5rem 0' }} onChange={e => pick(e.target.value)}>{items.map(p => <option key={p.id} value={p.id}>{p.name} ({count(p.id)})</option>)}</select>;
}
