// Demo leads: capture form, leads panel (list + export), and the hook everything shares.
import { useState, useSyncExternalStore } from 'react';
import { useApp } from '../store.jsx';
import { DISCOVERY } from '../lib/discovery.js';
import { ROLES, INTERESTS, getLeadState, subscribeLeads, addLead, removeLead, clearLeads, setActive, markExported, pending, findDuplicate, validateLead, answeredCount, toCsv, toJson, exportName, downloadFile } from '../lib/leads.js';

export const useLeads = () => useSyncExternalStore(subscribeLeads, getLeadState);

const STORAGE_NOTE = 'This browser isn’t saving leads (private mode or storage is full). They are only held in this tab, so export them before you close it.';
export const StorageNote = ({ ok }) => (ok ? null : <p className="err" role="alert" data-testid="storage-note">{STORAGE_NOTE}</p>);

export function LeadForm() {
  const { s, say, closeModal } = useApp(), L = useLeads();
  const [f, setF] = useState({ name: '', company: '', role: ROLES[0], phone: '', email: '', units: '', interests: [], notes: '', contactOk: true }), [err, setErr] = useState(''), [dup, setDup] = useState(null);
  const set = k => e => setF({ ...f, [k]: e.target.value });
  const toggle = i => setF({ ...f, interests: f.interests.includes(i) ? f.interests.filter(x => x !== i) : [...f.interests, i] });
  const save = force => {
    const bad = validateLead(f); if (bad) return setErr(bad);
    const d = findDuplicate(f, L.leads); if (d && force !== true) { setErr(''); return setDup(d); }
    addLead({ ...f, brand: s.brand.name, persona: s.role, screen: s.tab }); say('Lead saved: ' + f.company.trim()); closeModal();
  };
  return <>
    <h3>Capture a lead</h3><p className="lede">Who showed interest? This is saved on this device and kept when you start a new demo.</p>
    <StorageNote ok={L.ok} />
    <label>Contact name</label><input value={f.name} onChange={set('name')} placeholder="e.g. Ritah Nabukenya" />
    <label>Company or property</label><input value={f.company} onChange={set('company')} placeholder="e.g. Acacia Estates Ltd" />
    <label>Role</label><select value={f.role} onChange={set('role')}>{ROLES.map(r => <option key={r}>{r}</option>)}</select>
    <div className="split"><div><label>Phone / WhatsApp</label><input value={f.phone} onChange={set('phone')} placeholder="+256 …" /></div><div><label>Email</label><input value={f.email} onChange={set('email')} placeholder="name@company.com" /></div></div>
    <label>Units they manage</label><input type="number" min="0" value={f.units} onChange={set('units')} />
    <label>What caught their interest</label>
    {INTERESTS.map(i => <label key={i} className="chk" style={{ display: 'flex', gap: '.5rem', fontWeight: 400 }}><input type="checkbox" checked={f.interests.includes(i)} onChange={() => toggle(i)} /> {i}</label>)}
    <label>Notes</label><textarea rows="2" value={f.notes} onChange={set('notes')} />
    <label className="chk" style={{ display: 'flex', gap: '.5rem', fontWeight: 400 }}><input type="checkbox" checked={f.contactOk} onChange={e => setF({ ...f, contactOk: e.target.checked })} /> Agreed to be contacted about trying the software once it is built</label>
    {err && <p className="err" role="alert">{err}</p>}
    {dup && <div className="info" role="alert" data-testid="dup-warning">Looks like <b>{dup.company}</b> ({dup.name}) is already saved with this {dup.email && f.email && dup.email.toLowerCase() === f.email.trim().toLowerCase() ? 'email' : 'phone number'}. <button className="btn alt sm" onClick={() => save(true)}>Save anyway</button></div>}
    <p><button className="btn" onClick={() => save()}>Save lead</button></p>
  </>;
}

const when = iso => new Date(iso).toLocaleString('en-GB', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' });
const walk = l => (l.answers.followup ? (l.answers.followup.startsWith('Yes') ? 'Yes' : 'By email') : '–');

export default function Leads() {
  const { mut, setModal, say } = useApp(), L = useLeads(), todo = pending(L.leads);
  const [newOnly, setNewOnly] = useState(false), [clearing, setClearing] = useState(false), [word, setWord] = useState(''), [delId, setDelId] = useState(null);
  const list = newOnly ? todo : L.leads;
  const run = kind => {
    if (!list.length) return say('No leads to export');
    if (kind === 'csv') downloadFile(exportName('csv'), 'text/csv', toCsv(list)); else downloadFile(exportName('json'), 'application/json', toJson(list));
    markExported(list.map(l => l.id)); say(`${list.length} lead${list.length > 1 ? 's' : ''} exported as ${kind.toUpperCase()}`);
  };
  const interview = id => { setActive(id); mut(d => { d.tab = 'disc'; }); };
  return <>
    <h2>Leads</h2><p className="lede">People and companies who showed interest in the demo. Saved on this device, separate from the demo data, so a new demo never removes them.</p>
    <StorageNote ok={L.ok} />
    <div className="card">
      <div className="row" style={{ display: 'flex', gap: '.6rem', flexWrap: 'wrap', alignItems: 'center' }}>
        <b data-testid="lead-count">{L.leads.length} lead{L.leads.length === 1 ? '' : 's'}</b>
        <span className={`badge b-${todo.length ? 'a' : 'g'}`} data-testid="lead-pending">{todo.length ? `${todo.length} not yet exported` : 'All exported'}</span>
        <button className="btn sm" onClick={() => setModal(<LeadForm />)}>+ Capture lead</button>
        <button className="btn alt sm" onClick={() => run('csv')}>Export CSV</button>
        <button className="btn alt sm" onClick={() => run('json')}>Export JSON</button>
        <label className="chk" style={{ display: 'flex', gap: '.4rem', fontWeight: 400, margin: 0 }}><input type="checkbox" checked={newOnly} onChange={e => setNewOnly(e.target.checked)} /> New since last export only</label>
      </div>
    </div>
    {!L.leads.length ? <p className="lede">No leads yet. Use “Capture lead” in the bar above whenever someone shows interest.</p> :
      <div className="tw"><table><thead><tr><th>Captured</th><th>Company</th><th>Contact</th><th>Role</th><th>Phone</th><th>Email</th><th>Units</th><th>Interested in</th><th>Contact OK</th><th>Walkthrough</th><th>Interview</th><th>Status</th><th></th></tr></thead>
        <tbody>{L.leads.map(l => <tr key={l.id} data-testid={'lead-' + l.id}>
          <td>{when(l.at)}</td><td><b>{l.company}</b></td><td>{l.name}</td><td>{l.role}</td><td>{l.phone}</td><td>{l.email}</td><td className="num">{l.units}</td><td>{(l.interests || []).join(', ')}</td>
          <td>{l.contactOk ? 'Yes' : 'No'}</td><td>{walk(l)}</td><td>{answeredCount(l)}/{DISCOVERY.length}</td>
          <td><span className={`badge b-${l.exportedAt ? 'g' : 'a'}`}>{l.exportedAt ? 'Exported' : 'New'}</span></td>
          <td><button className="btn alt sm" onClick={() => interview(l.id)}>Interview</button> {delId === l.id
            ? <><button className="btn sm" onClick={() => { removeLead(l.id); setDelId(null); }}>Confirm delete</button> <button className="btn alt sm" onClick={() => setDelId(null)}>Cancel</button></>
            : <button className="btn alt sm" aria-label={'Delete ' + l.company} onClick={() => setDelId(l.id)}>Delete</button>}</td></tr>)}</tbody></table></div>}
    {L.leads.length > 0 && <div className="card" style={{ marginTop: '1rem' }}>
      {!clearing ? <button className="btn alt sm" onClick={() => setClearing(true)}>Clear all leads…</button> : <>
        <p>{todo.length ? <b>{todo.length} lead{todo.length > 1 ? 's have' : ' has'} not been exported yet. </b> : null}This permanently deletes all {L.leads.length} leads from this device. Type <b>DELETE</b> to confirm.</p>
        <input aria-label="Type DELETE" value={word} onChange={e => setWord(e.target.value)} style={{ maxWidth: '12rem' }} />
        <p><button className="btn sm" disabled={word !== 'DELETE'} onClick={() => { clearLeads(); setClearing(false); setWord(''); say('All leads cleared'); }}>Delete all leads</button> <button className="btn alt sm" onClick={() => { setClearing(false); setWord(''); }}>Cancel</button></p></>}
    </div>}
  </>;
}
