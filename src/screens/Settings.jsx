import { useApp } from '../store.jsx';
import { UGX } from '../lib/calc.js';
import { Pill } from '../components/ui.jsx';
import { InviteModal, CompareModal } from '../components/modals.jsx';
import BrandEditor from '../components/BrandEditor.jsx';

// ---- small helpers bound to s.set via dotted paths ----
const read = (s, p) => p.split('.').reduce((o, k) => o[k], s.set);
function useField() {
  const { s, mut } = useApp();
  return { s, get: p => read(s, p), put: (p, v) => mut(d => { const k = p.split('.'), l = k.pop(); k.reduce((o, x) => o[x], d.set)[l] = v; }) };
}
const F = ({ k, type = 'text', ph = '', ...rest }) => { const { get, put } = useField(); return <input type={type} placeholder={ph} value={get(k)} onChange={e => put(k, e.target.value)} {...rest} />; };
const Sel = ({ k, opts }) => { const { get, put } = useField(); return <select value={get(k)} onChange={e => put(k, e.target.value)}>{opts.map(o => <option key={o}>{o}</option>)}</select>; };
const Sw = ({ k }) => { const { get, put } = useField(); return <button className="sw" aria-pressed={!!get(k)} aria-label="Toggle" onClick={() => put(k, !get(k))} />; };
const Row = ({ l, sub, children }) => <div className="srow"><div><b>{l}</b>{sub && <small>{sub}</small>}</div><div>{children}</div></div>;
const Hd = ({ t, s }) => <div className="sph"><h3>{t}</h3><p>{s}</p></div>;
const Save = ({ m, l }) => { const { say } = useApp(); return <div className="sav"><button className="btn" onClick={() => say(m)}>{l}</button></div>; };
const Tr = ({ k, t, d, children }) => { const { get } = useField(); return (
  <div className="trow"><div style={{ flex: 1, minWidth: 200 }}><b>{t}</b><br /><small style={{ color: 'var(--mute)' }}>{d}</small></div>
    <div style={{ display: 'flex', alignItems: 'center', gap: '.6rem', flexWrap: 'wrap' }}>{children}<span className={`badge ${get(k) ? 'b-g' : 'b-n'}`}>{get(k) ? 'ON' : 'OFF'}</span><Sw k={k} /></div></div>); };
const Tool = ({ ic, t, d, bc, bt, children }) => (
  <div className="trow"><div style={{ display: 'flex', gap: '.8rem', alignItems: 'center', flex: 1, minWidth: 220 }}><span className="ico">{ic}</span><div><b>{t}</b><br /><small style={{ color: 'var(--mute)' }}>{d}</small></div></div>
    <div style={{ display: 'flex', gap: '.6rem', alignItems: 'center', flexWrap: 'wrap' }}><span className={`badge ${bc}`}>{bt}</span>{children}</div></div>);

// ---- panels ----
const Profile = () => { const { say } = useApp(); return <>
  <Hd t="Profile" s="Your name, photo and contact details" />
  <div className="spb">
    <Row l="Photo" sub="Shown on receipts and reports"><div style={{ display: 'flex', gap: '1rem', alignItems: 'center', flexWrap: 'wrap' }}><div className="avl">KH</div>
      <div><button className="btn sm" onClick={() => say('Photo picker (demo)')}>Change photo</button> <button className="btn alt sm" onClick={() => say('Photo picker (demo)')}>Remove</button><p className="hint">JPG, PNG or WebP · Max 5MB</p></div></div></Row>
    <Row l="Name"><div className="split"><F k="fn" /><F k="ln" /></div></Row>
    <Row l="Email" sub="Login & reports"><F k="em" type="email" /></Row>
    <Row l="Mobile" sub="SMS & WhatsApp"><F k="ph" /></Row>
    <Save m="Profile saved" l="Save profile" />
  </div></>; };

const Security = () => { const { s, setModal } = useApp(); return <>
  <Hd t="Security & Roles" s="Who can see and change what in your workspace" />
  <div className="spb">
    <div className="info">Caretakers can log work but cannot edit or delete rent receipts. Every action is recorded.</div>
    {s.set.staff.map(m => <div key={m.n} className="trow"><div style={{ flex: 1, minWidth: 200 }}><b>{m.n}</b> <small style={{ color: 'var(--mute)' }}>({m.r})</small><br /><small style={{ color: 'var(--mute)' }}>{m.p}</small></div><span className={`badge ${m.c}`}>{m.b}</span></div>)}
    <div className="sav" style={{ justifyContent: 'flex-start' }}><button className="btn" onClick={() => setModal(<InviteModal />)}>+ Invite Staff / Caretaker / Observer</button></div>
  </div></>; };

const Notifications = () => <>
  <Hd t="Notifications" s="Automated reminders to tenants and caretakers" />
  <div className="spb">
    <Tr k="tg.inv" t="Upcoming rent invoice reminder" d="WhatsApp/SMS invoice sent before the due date"><Sel k="invd" opts={['1','2','3','5','7']} /> days before</Tr>
    <Tr k="tg.od" t="Overdue rent arrears escalation" d="Escalates if rent stays unpaid">After <Sel k="odd" opts={['1','3','5','7']} /> days · <Sel k="odm" opts={['Auto (WhatsApp → SMS)','WhatsApp only','SMS only']} /></Tr>
    <Tr k="tg.ls" t="Lease expiry & renewal alert" d="Alerts you 60 days and 30 days before lease end" />
    <Tr k="tg.wm" t="Monthly water sub-meter reminder" d="Prompts the site caretaker on the 25th of every month to submit NWSC sub-meter photos" />
    <Save m="Notification settings saved" l="Save notifications" />
  </div></>;

const Collection = () => { const { s, get, put } = useField(); return <>
  <Hd t="Collection Details & Entity" s="How tenants pay you and what appears on receipts" />
  <div className="spb">
    <div className="info">These details are shown on tenant monthly invoices so tenants pay rent directly to your bank or merchant code. The software only logs proofs and issues QR receipts.</div>
    <h3>Rent payment instructions</h3>
    <Row l="Bank name"><Sel k="bank" opts={['Stanbic Bank Uganda','Equity Bank Uganda','Centenary Bank','Housing Finance Bank','DFCU Bank']} /></Row>
    <Row l="Account name"><F k="an" /></Row><Row l="Account number"><F k="ac" /></Row><Row l="Branch"><F k="br" /></Row>
    <Row l="Mobile money merchant code" sub="Optional · MTN MoMo / Airtel"><F k="momo" /></Row>
    <h3>Business & tax details</h3><p className="hint">Printed on official Section 24 receipts.</p>
    <Row l="Owner type" sub="Drives the URA tax estimate in Billing"><div className="pills">{[['individual','Individual Owner'],['company','Company (Ltd)']].map(([k, l]) => <Pill key={k} on={s.set.ent === k} onClick={() => put('ent', k)}>{l}</Pill>)}</div></Row>
    <Row l="Company / landlord name"><F k="co" /></Row><Row l="URSB registration no."><F k="ursb" /></Row><Row l="URA TIN"><F k="tin" /></Row>
    <Row l="VAT registered" sub="18% on commercial arcades"><div style={{ display: 'flex', alignItems: 'center', gap: '.6rem' }}><span className={`badge ${get('vat') ? 'b-g' : 'b-n'}`}>{get('vat') ? 'ON' : 'OFF'}</span><Sw k="vat" /></div></Row>
    {get('vat') && <Row l="VAT number"><F k="vatn" ph="e.g. 1001234567" /></Row>}
    <Save m="Collection details saved" l="Save details" />
  </div></>; };

const Plan = () => { const { s, setModal } = useApp(); const n = s.units.length, pro = n > 5; return <>
  <Hd t="Plan & Billing" s="Your plan and usage" />
  <div className="spb">
    <div className="info">Early-adopter pilot: you are not charged and no payment method is needed.</div>
    <Row l="Current plan"><span className={`badge ${pro ? 'b-a' : 'b-g'}`} style={{ fontSize: '.88rem' }}>{pro ? 'Pro Portfolio Plan (6+ Units: UGX 3,000 / unit / mo)' : 'Freemium Starter Plan (1–5 Units: UGX 0/mo)'}</span></Row>
    <Row l="Usage summary"><b>{n} Active Units Managed</b><br /><small>Current billing: Free Early-Adopter Pilot (UGX 0)</small></Row>
    <Row l="After the pilot" sub="Estimated per month"><b>{UGX(pro ? n * 3000 : 0)}</b></Row>
    <div className="sav" style={{ justifyContent: 'flex-start' }}><button className="btn" onClick={() => setModal(<CompareModal />)}>View Plan Comparison</button></div>
  </div></>; };

const Integrations = () => { const { s, mut, say } = useApp(); const c = s.set; return <>
  <Hd t="Integrations" s="The tools you connect" />
  <div className="spb">
    <h3>Connected tools</h3>
    <Tool ic="💬" t="WhatsApp Business" d="Monthly rent invoices, Section 24 QR receipts and arrears reminders" bc="b-g" bt="Connected"><button className="btn alt sm" onClick={() => mut(d => { d.set.tab = 'noti'; })}>Notification settings</button></Tool>
    <Tool ic="📊" t="Excel / CSV import & export" d="Import existing rent rolls or export monthly owner NOI statements for QuickBooks, Xero or Tally" bc="b-g" bt="Active"><button className="btn alt sm" onClick={() => say('Import started (demo)')}>Import</button> <button className="btn alt sm" onClick={() => say('Export ready (demo)')}>Export</button></Tool>
    <Tool ic="📅" t="Google Calendar" d="Sync lease expiry dates and scheduled maintenance visits" bc={c.gcal ? 'b-g' : 'b-a'} bt={c.gcal ? 'Connected' : 'Not connected'}><button className={`btn ${c.gcal ? 'alt ' : ''}sm`} onClick={() => { mut(d => { d.set.gcal = !d.set.gcal; }); say(c.gcal ? 'Google Calendar disconnected' : 'Google Calendar connected (demo)'); }}>{c.gcal ? 'Disconnect' : 'Connect'}</button></Tool>
  </div></>; };

const Brand = () => <>
  <Hd t="Brand Appearance" s="Swap your logo, colour or portal link any time" />
  <div className="spb" style={{ paddingTop: '1rem' }}><BrandEditor showSender /></div></>;

const Address = () => <>
  <Hd t="Property Office Address" s="Printed on invoices, receipts and notices" />
  <div className="spb">
    {[['bp','Building / Plot'],['st','Street / Road'],['sub','Suburb / Parish'],['div','Division'],['city','City / District'],['cty','Country']].map(([k, l]) => <Row key={k} l={l}><F k={'addr.' + k} /></Row>)}
    <Save m="Address saved" l="Save address" />
  </div></>;

const PANELS = { profile: Profile, sec: Security, noti: Notifications, coll: Collection, plan: Plan, int: Integrations, brand: Brand, addr: Address };
const GROUPS = [['ACCOUNT', [['profile','👤','Profile'],['sec','🔒','Security & Roles'],['noti','🔔','Notifications']]], ['FINANCE & BILLING', [['coll','🏦','Collection Details & Entity'],['plan','💳','Plan & Billing']]], ['PLATFORM', [['brand','🎨','Brand Appearance'],['int','🔗','Integrations'],['addr','📍','Property Office Address']]]];

export default function Settings() {
  const { s, mut } = useApp(); const Panel = PANELS[s.set.tab];
  return <>
    <div className="sthead">
      <div><div className="eyebrow">YOUR WORKSPACE</div><h2 style={{ margin: 0 }}>Settings</h2><p className="lede" style={{ margin: 0 }}>Manage your account, team access, billing details and branding.</p></div>
      <div className="who"><span className="avl" style={{ width: 40, height: 40, fontSize: '.9rem' }}>KH</span><div><small style={{ color: 'var(--mute)', fontWeight: 700, letterSpacing: '.08em', fontSize: '.65rem' }}>SIGNED IN AS</small><br /><b>{s.set.em}</b></div><span className="badge b-g">Property Manager</span></div>
    </div>
    <div className="stw">
      <nav className="snav">{GROUPS.map(([g, items]) => <div key={g}><h4>{g}</h4>{items.map(([k, ic, l]) => <button key={k} aria-current={s.set.tab === k} onClick={() => mut(d => { d.set.tab = k; })}><i>{ic}</i>{l}</button>)}</div>)}</nav>
      <section className="spane"><Panel /></section>
    </div>
  </>;
}
