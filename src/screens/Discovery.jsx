// Co-design discovery interview. Answers save straight onto the lead being interviewed, so each interview becomes a row in the export.
import { useApp } from '../store.jsx';
import { DISCOVERY, FOLLOWUP_PM } from '../lib/discovery.js';
import { setAnswer, setActive, answeredCount } from '../lib/leads.js';
import { useLeads, LeadForm, StorageNote } from '../components/Leads.jsx';
import { Pill } from '../components/ui.jsx';

function Question({ q, n, lead }) {
  const a = lead ? lead.answers : {}, off = !lead, put = v => setAnswer(lead.id, q.id, v), v = a[q.id];
  return <div className="card" data-testid={'q-' + q.id}><b>{n}.</b> {q.q}
    {q.type === 'text' && <textarea rows="2" disabled={off} aria-label={q.q} placeholder="Owner’s answer…" value={v || ''} onChange={e => put(e.target.value)} />}
    {q.type === 'scale' && <><div className="pills">{Array.from({ length: q.max - q.min + 1 }, (_, i) => q.min + i).map(k => <Pill key={k} on={v === k} onClick={() => !off && put(k)}>{k}</Pill>)}</div><small className="lede">1 = {q.lo} · 5 = {q.hi}</small></>}
    {q.type === 'single' && <div className="pills" style={{ flexDirection: 'column', alignItems: 'flex-start' }}>{q.options.map(o => <Pill key={o} on={v === o} onClick={() => !off && put(o)}>{o}</Pill>)}</div>}
    {q.type === 'single' && q.other && <input disabled={off} aria-label={'Other: ' + q.id} placeholder="Other…" value={a[q.id + '_other'] || ''} onChange={e => setAnswer(lead.id, q.id + '_other', e.target.value)} />}
    {q.type === 'single' && q.note && <input disabled={off} aria-label={'Notes: ' + q.id} placeholder="Notes (optional)…" value={a[q.id + '_note'] || ''} onChange={e => setAnswer(lead.id, q.id + '_note', e.target.value)} />}
    {q.id === 'followup' && v === FOLLOWUP_PM && <input aria-label="Property management lead name and email" placeholder="Lead’s name and email" value={a.followup_contact || ''} onChange={e => setAnswer(lead.id, 'followup_contact', e.target.value)} />}
    {q.type === 'multi' && <>{q.options.map(o => <label key={o} className="chk" style={{ display: 'flex', gap: '.5rem', fontWeight: 400 }}><input type="checkbox" disabled={off} checked={(v || []).includes(o)} onChange={() => put((v || []).includes(o) ? v.filter(x => x !== o) : [...(v || []), o])} /> {o}</label>)}
      {q.other && <input disabled={off} aria-label={'Other: ' + q.id} placeholder="Other…" value={a[q.id + '_other'] || ''} onChange={e => setAnswer(lead.id, q.id + '_other', e.target.value)} />}</>}
  </div>;
}

export default function Discovery() {
  const { setModal, mut, say } = useApp(), L = useLeads(), lead = L.leads.find(l => l.id === L.activeId) || null;
  return <>
    <h2>Co-design discovery questions</h2><p className="lede">Ask these while walking the owner through the demo. Answers save on the lead you pick, and come out in the CSV/JSON export.</p>
    <StorageNote ok={L.ok} />
    <div className="card" style={{ display: 'flex', gap: '.6rem', flexWrap: 'wrap', alignItems: 'center' }}>
      <label style={{ margin: 0 }}>Interviewing</label>
      <select aria-label="Lead being interviewed" value={lead ? lead.id : ''} onChange={e => setActive(e.target.value || null)} style={{ maxWidth: '18rem' }}>
        <option value="">Choose a lead…</option>{L.leads.map(l => <option key={l.id} value={l.id}>{l.company} · {l.name}</option>)}</select>
      <button className="btn sm" onClick={() => setModal(<LeadForm />)}>+ New lead</button>
      {lead && <span className="badge b-g" data-testid="answered">{answeredCount(lead)}/{DISCOVERY.length} answered</span>}
      {lead && (L.ok
        ? <span className="lede" style={{ margin: 0 }} data-testid="saved">{lead.savedAt ? `✓ Saved ${new Date(lead.savedAt).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}` : 'Answers save automatically'}</span>
        : <span className="err" style={{ margin: 0 }} data-testid="saved">Not saved: this browser is blocking storage. Export now.</span>)}
    </div>
    {!lead && <p className="info" data-testid="pick-lead">Pick or capture a lead first so their answers are saved.</p>}
    {DISCOVERY.map((q, i) => <Question key={q.id} q={q} n={i + 1} lead={lead} />)}
    {lead && <p><button className="btn" onClick={() => { const name = lead.company; setActive(null); mut(d => { d.tab = 'leads'; }); say(`Saved: ${name} (${answeredCount(lead)}/${DISCOVERY.length} answered)`); }}>Done · back to leads</button> <small className="lede">Your answers are already saved. This just closes the interview so the next lead starts fresh.</small></p>}
  </>;
}
