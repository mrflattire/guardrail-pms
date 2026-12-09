import { useApp } from '../store.jsx';
import { generate, nm } from '../lib/data.js';

// The "add property" form. Used inline on the Properties tab and in the pop-up opened from the dashboard.
export default function PropertyForm({ onDone, compact = false }) {
  const { s, mut, say } = useApp();
  const b = s.bld, ns = nm(Math.max(0, b.n || 0), b.pre, b.flo);
  const txt = k => e => mut(d => { d.bld[k] = e.target.value; });
  const num = k => e => mut(d => { d.bld[k] = +e.target.value || 0; });
  const go = () => {
    if (!b.name.trim()) return say('Enter a property name');
    mut(generate);
    say(`${b.name.trim()}: ${Math.max(1, Math.min(60, b.n || 1))} units created, all VACANT`);
    if (onDone) onDone();
  };
  return <>
    <div className={compact ? '' : 'grid'}>
      <div className="card"><h3 style={{ marginTop: 0 }}>Property details</h3>
        <label>Name</label><input value={b.name} placeholder="e.g. Mukwano Plaza Annex" onChange={txt('name')} />
        <label>Type</label><select value={b.type} onChange={txt('type')}>{['Residential Apartments', 'Commercial Arcade', 'Mixed-Use'].map(x => <option key={x}>{x}</option>)}</select>
        <label>Location</label><input value={b.loc} placeholder="Suburb, Division, City" onChange={txt('loc')} />
        <label>Floors / blocks</label><input type="number" min="1" max="10" value={b.flo} onChange={num('flo')} />
        <label>Number of units</label><input type="number" min="1" max="60" value={b.n} onChange={num('n')} />
        <label>Naming format</label><select value={b.pre} onChange={txt('pre')}>{[['ab', 'A1–A12, B1–B12'], ['fl', '101–106, 201–206'], ['sq', 'Unit 01–24']].map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>
      </div>
      <div className="card"><h3 style={{ marginTop: 0 }}>Default monthly rent</h3>
        {[['r1', '1-Bedroom'], ['r2', '2-Bedroom'], ['r3', '3-Bedroom']].map(([k, l]) => <div key={k}><label>{l} (UGX)</label><input type="number" value={b[k]} onChange={num(k)} /></div>)}
        <label>Service charge: security & common areas (UGX / month)</label><input type="number" value={b.svc} onChange={num('svc')} />
        <label>Garbage collection (UGX / month)</label><input type="number" value={b.garb} onChange={num('garb')} />
      </div>
    </div>
    <p><b>Ready to generate {ns.length} units</b>{ns.length ? ` (${ns[0]} … ${ns[ns.length - 1]})` : ''}{s.props.length ? ' · IDs get a short prefix so they stay unique' : ''}</p>
    <button className="btn gold" onClick={go}>Generate Building Units</button>
  </>;
}
