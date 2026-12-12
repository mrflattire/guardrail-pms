import { useApp } from './store.jsx';
import { PLATFORM } from './config.js';
import { TABS, sample, applyDemoBrand } from './lib/data.js';
import { DEMO_BRANDS } from './lib/brand.js';
import { BrandMark } from './components/brand.jsx';
import Onboarding from './screens/Onboarding.jsx';
import Properties from './screens/Properties.jsx';
import Dashboard from './screens/Dashboard.jsx';
import Tenants from './screens/Tenants.jsx';
import Billing from './screens/Billing.jsx';
import ServiceCharge from './screens/ServiceCharge.jsx';
import Maintenance from './screens/Maintenance.jsx';
import Reports from './screens/Reports.jsx';
import Discovery from './screens/Discovery.jsx';
import Leads, { LeadForm } from './components/Leads.jsx';
import { useState } from 'react';
import Settings from './screens/Settings.jsx';
import { Meters, WorkOrders, Handover } from './screens/Caretaker.jsx';
import { Statement, ReportIssue, Notices } from './screens/Tenant.jsx';
import RentOrder from './screens/RentOrder.jsx';
import Sponsor from './screens/Sponsor.jsx';
import { getU } from './lib/calc.js';
import { Gallery, AuditLog } from './screens/Observer.jsx';

const VIEWS = { onb: Onboarding, props: Properties, dash: Dashboard, ten: Tenants, bill: Billing, util: ServiceCharge, mnt: Maintenance, exp: Reports, disc: Discovery, leads: Leads, set: Settings, meters: Meters, wo: WorkOrders, hand: Handover, pay: RentOrder, sp: Sponsor, stmt: Statement, report: ReportIssue, notice: Notices, gal: Gallery, audit: AuditLog };
const ROLES = [['O', 'Owner / Manager'], ['C', 'Caretaker'], ['T', 'Tenant Portal'], ['D', 'Diaspora Observer'], ['S', 'Sponsor (guest)']];
const PORTAL = { O: 'Owner workspace', C: 'Caretaker', T: 'Tenant portal', D: 'Remote owner view', S: 'Secure payment link' };
const PERSONA = { O: 'David Musoke · Property Manager', C: 'Peter Kato · Site Caretaker', T: '', D: 'Dr. Denis Mukasa · London, UK', S: '' };

export default function App() {
  const { s, mut, say, setModal, resetDemo } = useApp(), [confirmNew, setConfirmNew] = useState(false);
  const tabs = TABS[s.role], tab = tabs.some(t => t[0] === s.tab) ? s.tab : tabs[0][0], View = VIEWS[tab];
  const pick = r => mut(d => { d.role = r; d.tab = TABS[r][0][0]; if ((r === 'O' || r === 'T') && d.ob.step === 1) d.ob.who = r; });
  const me = getU(s, s.me), sp = s.delegations[s.delegations.length - 1], persona = s.role === 'T' ? (me && me.t ? `${me.t} · Unit ${me.id}` : 'Tenant') : s.role === 'S' ? (sp ? `${sp.name} · guest payer` : 'Guest payer') : PERSONA[s.role];
  const cur = s.brand.name === PLATFORM.name ? 'default' : (DEMO_BRANDS.find(b => b.name === s.brand.name)?.key || 'custom');
  return <>
    <div className="stk">
      <div className="demobar"><div className="dbi">
        <span className="dbt">{PLATFORM.name} demo</span>
        <div className="roles">{ROLES.map(([r, l]) => <button key={r} aria-pressed={s.role === r} onClick={() => pick(r)}>{l}</button>)}</div>
        <label className="dbl">Switch Demo Brand
          <select value={cur} onChange={e => mut(d => applyDemoBrand(d, e.target.value))}>
            <option value="default">{PLATFORM.name} (default)</option>
            {DEMO_BRANDS.map(b => <option key={b.key} value={b.key}>{b.name}</option>)}
            {cur === 'custom' && <option value="custom">Your brand</option>}
          </select></label>
        <button className="btn light sm" onClick={() => { mut(sample); say('Sample Kampala building loaded'); }}>Load Sample Kampala Building</button>
        <button className="btn light sm" onClick={() => setModal(<LeadForm />)}>Capture lead</button>
        {confirmNew
          ? <span className="dbl">Reset the demo? Saved leads are kept. <button className="btn light sm" onClick={() => { resetDemo(); setConfirmNew(false); say('New demo ready. Leads are kept.'); }}>Yes, reset</button> <button className="btn light sm" onClick={() => setConfirmNew(false)}>Cancel</button></span>
          : <button className="btn light sm" onClick={() => setConfirmNew(true)}>New demo</button>}
      </div></div>
      <header><div className="top">
        <BrandMark brand={s.brand} size={40} inv />
        <div className="hb"><b>{s.brand.name}</b><small>{PORTAL[s.role]}</small></div>
        <div className="who2">{persona}</div>
      </div></header>
    </div>
    <nav className="subnav">{tabs.map(([k, l]) => <button key={k} aria-selected={tab === k} onClick={() => mut(d => { d.tab = k; })}>{l}</button>)}</nav>
    {s.role === 'D' && <div className="rob"><span className="badge b-g">Read-Only Remote Owner Audit</span><span className="lede" style={{ margin: 0 }}>Owner of {s.props.length > 1 ? s.props.length + ' properties' : s.props[0]?.name || 'the portfolio'}. You can view everything and change nothing.</span></div>}
    <main><View /></main>
  </>;
}
