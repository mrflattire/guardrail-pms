import { useApp } from '../store.jsx';
import { PLATFORM } from '../config.js';
import { portalHost } from '../lib/brand.js';
import { BrandMark } from '../components/brand.jsx';
import BrandEditor from '../components/BrandEditor.jsx';

const Req = () => <span className="req">*</span>;

export default function Onboarding() {
  const { s, mut, say } = useApp();
  const o = s.ob, own = o.who === 'O', name = own ? 'David Musoke' : 'Sarah Namukasa';
  const set = p => mut(d => { Object.assign(d.ob, p); });
  const ok = o.step === 1
    ? /\S+@\S+\.\S+/.test(o.email) && o.phone.replace(/\D/g, '').length >= 9 && o.agree
    : !!o.nat && (o.verified || (o.alt && !!o.idfile));
  const hint = ok ? '' : !o.nat ? 'Select your nationality to continue.' : o.alt ? 'Upload a photo of your ID to continue.' : 'Verify your NIN with NIRA to continue.';
  const verify = () => {
    if (/^[A-Z]{2}[A-Z0-9]{12}$/.test(o.nin)) { set({ verified: true, vname: name, err: '' }); say('NIRA check passed (simulated)'); }
    else set({ err: 'That NIN isn’t valid. It must be 14 characters and start with two letters. Demo: CM9800123ABCDE' });
  };

  let body;
  if (o.step === 4) body = (
    <div className="ob">
      <h1>You’re verified</h1><p className="lede">Your {own ? 'owner' : 'tenant'} account is ready.</p>
      <p><span className="badge b-g">✓ Identity verified</span></p>
      <p><b>{o.vname || name}</b><br />{o.email}<br />+256 {o.phone}</p>
      {own && <p className="hint">Your workspace is branded as <b>{s.brand.name}</b> at {portalHost(s.brand)}.</p>}
      <button className="obbtn" onClick={() => mut(d => { d.role = d.ob.who; d.tab = d.ob.who === 'O' ? 'props' : 'stmt'; })}>Open my portal</button>
    </div>
  );
  else if (o.step === 3) body = (
    <div className="ob">
      <h1>Brand your workspace</h1><p className="lede">Your name, logo and colour appear on your portal, invoices, receipts and messages. Watch the panel on the left update as you go.</p>
      <BrandEditor />
      <button className="obbtn" disabled={!s.brand.name.trim()} onClick={() => set({ step: 4 })}>Continue</button>
      <p className="hint c">{s.brand.name.trim() ? '' : 'Enter your brand name to continue.'}</p>
    </div>
  );
  else if (o.step === 2) body = (
    <div className="ob">
      <h1>Complete Your Profile</h1><p className="lede">Provide your identity details to finish setting up your account</p>
      <label htmlFor="nat">Nationality <Req /></label>
      <div className="fld"><span className="ic">⚑</span>
        <select id="nat" value={o.nat} onChange={e => set({ nat: e.target.value, alt: !!e.target.value && e.target.value !== 'Ugandan', verified: false, err: '' })}>
          <option value="">--Select Nationality</option>{['Ugandan','Kenyan','Tanzanian','Rwandan','Other'].map(n => <option key={n}>{n}</option>)}
        </select></div>
      {o.nat && !o.alt && <>
        <label htmlFor="nin">NIN <Req /></label>
        <div className="fld"><span className="ic">☝</span><input id="nin" maxLength={14} placeholder="ENTER YOUR 14-CHARACTER NIN" value={o.nin} style={{ textTransform: 'uppercase' }} onChange={e => set({ nin: e.target.value.toUpperCase(), err: '' })} /></div>
        <p className="hint">ⓘ NIN must be 14 characters and start with letters</p>
        {o.err && <p className="hint" style={{ color: 'var(--red)' }}>{o.err}</p>}
        {o.verified ? <div className="pane"><span className="ok">✓ Verified with NIRA</span><br /><b>{o.vname}</b></div> : <button className="obbtn" style={{ marginTop: '.2rem' }} onClick={verify}>Verify with NIRA</button>}
        <p className="c"><button className="lnk" onClick={() => set({ nin: 'CM9800123ABCDE', err: '' })}>Fill demo NIN</button> · <button className="lnk" onClick={() => set({ alt: true })}>Use another ID instead</button></p>
      </>}
      {o.nat && o.alt && <>
        <label htmlFor="idt">ID type</label>
        <div className="fld"><select id="idt" value={o.idtype} onChange={e => set({ idtype: e.target.value })}>{['Passport','Driving permit','Refugee ID'].map(n => <option key={n}>{n}</option>)}</select></div>
        <label>Photo of ID <Req /></label>
        <input type="file" accept="image/*" onChange={e => set({ idfile: (e.target.files[0] || {}).name || '' })} />
        {o.idfile && <p className="hint ok">✓ {o.idfile} uploaded. Manual review within 24 hours.</p>}
        {o.nat === 'Ugandan' && <p className="c"><button className="lnk" onClick={() => set({ alt: false })}>Use my NIN instead</button></p>}
      </>}
      {own && <><label htmlFor="co">Owner, agency or company name</label><div className="fld"><input id="co" placeholder="e.g. Kampala Heights Properties Ltd" value={o.co} onChange={e => set({ co: e.target.value })} /></div></>}
      <button className="obbtn" disabled={!ok} onClick={() => mut(d => { d.ob.vname = d.ob.vname || name; d.ob.step = own ? 3 : 4; if (own && d.brand.name === PLATFORM.name) d.brand.name = d.ob.co || d.set.co; })}>Complete Profile</button>
      <p className="hint c">{hint}</p>
      <p className="c hint">🛡 Your identity information is encrypted and handled securely.</p>
    </div>
  );
  else body = (
    <div className="ob">
      <h1>Create your account</h1><p className="lede">Sign up in a minute. Next you’ll verify your identity.</p>
      <div className="seg">{[['O','I’m an owner / manager'],['T','I’m a tenant']].map(([k, l]) => <button key={k} aria-pressed={o.who === k} onClick={() => set({ who: k, verified: false })}>{l}</button>)}</div>
      <label htmlFor="em">Email Address <Req /></label>
      <div className="fld"><span className="ic">✉</span><input id="em" type="email" placeholder="your.email@example.com" value={o.email} onChange={e => set({ email: e.target.value })} /></div>
      <label htmlFor="ph">Phone Number <Req /></label>
      <div className="fld"><span className="pre">+256</span><input id="ph" inputMode="numeric" placeholder="700000000" value={o.phone} onChange={e => set({ phone: e.target.value })} /></div>
      <label className="chk"><input type="checkbox" checked={o.agree} onChange={e => set({ agree: e.target.checked })} /><span>I agree to the <a>Terms and Conditions</a> and <a>Privacy Policy</a></span></label>
      <button className="obbtn" disabled={!ok} onClick={() => set({ step: 2 })}>Create Account</button>
      <p className="c" style={{ color: 'var(--mute)' }}>Already have an account? <button className="lnk" onClick={() => say('Sign in is not part of this demo')}>Sign In</button></p>
      <p className="c"><button className="lnk" onClick={() => set({ email: own ? 'info@kampalaheights.example' : 'sarah.namukasa@example.com', phone: '772000111', agree: true })}>Fill demo details</button></p>
    </div>
  );

  return (
    <div className="auth">
      <aside className="auth-l">
        <div className="auth-brand"><BrandMark brand={s.brand} size={48} inv /><span>{s.brand.name}</span></div>
        {o.step === 3 ? (
          <div className="pv"><small>Live preview</small>
            <div className="pvc"><div className="pvh"><BrandMark brand={s.brand} size={28} inv />{s.brand.name}</div>
              <div className="pvb">Rent due 01 Dec · <b>UGX 1,350,000</b><button className="mock" type="button" tabIndex={-1}>Pay your landlord directly</button></div></div>
            <div className="pvu">{portalHost(s.brand)}</div></div>
        ) : (<>
          <p>Run your whole building from one place.</p>
          <ul><li>✓ Bulk-create a building in one click</li><li>✓ QR-verified rent receipts</li><li>✓ Caretaker accountability on repairs and expenses</li></ul>
        </>)}
        <p className="aw">Powered by {PLATFORM.name}</p>
      </aside>
      <section className="auth-r">{body}</section>
    </div>
  );
}
