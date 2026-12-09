import { useEffect, useState } from 'react';
import { useApp } from '../store.jsx';
import { BrandMark } from './brand.jsx';
import { SWATCHES, validHex, normHex, monogram, portalHost } from '../lib/brand.js';
import { processLogo } from '../lib/logo.js';

// Shared by onboarding ("Brand your workspace") and Settings ("Brand Appearance").
export default function BrandEditor({ showSender = false }) {
  const { s, mut, say } = useApp(); const b = s.brand;
  const [err, setErr] = useState(''), [hx, setHx] = useState(b.color), [copied, setCopied] = useState(false);
  useEffect(() => setHx(b.color), [b.color]);
  const put = p => mut(d => { Object.assign(d.brand, p); });
  const pick = async e => { const f = e.target.files[0]; e.target.value = ''; if (!f) return; try { put({ logo: await processLogo(f) }); setErr(''); say('Logo updated'); } catch (x) { setErr(x.message); } };
  const host = portalHost(b);
  const copy = () => { try { navigator.clipboard?.writeText('https://' + host); } catch { /* clipboard may be blocked */ } setCopied(true); setTimeout(() => setCopied(false), 2000); };
  return <div>
    <span className="freepill">✓ Automatic White-Label Branding Included Free (UGX 0)</span>
    <label htmlFor="bn">Company / property brand name <span className="req">*</span></label>
    <div className="fld"><input id="bn" value={b.name} maxLength={80} onChange={e => put({ name: e.target.value })} /></div>

    <label>Logo</label>
    <div style={{ display: 'flex', gap: '1rem', alignItems: 'center', flexWrap: 'wrap' }}>
      <BrandMark brand={b} size={56} />
      <div><label className="btn alt sm" style={{ margin: 0, cursor: 'pointer' }}>Upload logo<input type="file" hidden accept="image/png,image/jpeg,image/webp" onChange={pick} /></label>
        {b.logo && <> <button className="btn alt sm" onClick={() => put({ logo: null })}>Remove</button></>}
        <p className="hint" style={{ margin: '.3rem 0 0' }}>PNG, JPG or WebP · Max 5MB. No logo? We use the monogram <b>{monogram(b.name)}</b>.</p></div>
    </div>
    {err && <p className="err" role="alert">{err}</p>}

    <label>Primary brand colour</label>
    <div className="swatches">
      {SWATCHES.map(([n, c]) => <button key={c} className="swb" style={{ background: c }} aria-label={n} title={n} aria-pressed={b.color.toLowerCase() === c} onClick={() => put({ color: c })} />)}
      <input type="color" aria-label="Pick a colour" value={b.color} style={{ width: 44, height: 36, padding: 2 }} onChange={e => put({ color: e.target.value })} />
      <input aria-label="Hex colour" value={hx} maxLength={7} style={{ width: 100 }} onChange={e => { setHx(e.target.value); if (validHex(e.target.value)) put({ color: normHex(e.target.value) }); }} />
    </div>
    <p className="hint">Button and header text colour is chosen automatically so it stays readable.</p>

    <label>Your branded portal link</label>
    <div className="fld"><input readOnly value={host} aria-label="Portal link" /></div>
    <p><button className="btn alt sm" onClick={copy}>{copied ? 'Copied ✓' : 'Copy Branded Portal Link'}</button></p>

    {showSender && <><label htmlFor="sid">SMS sender ID</label>
      <div className="fld"><input id="sid" maxLength={11} value={s.set.sid} onChange={e => mut(d => { d.set.sid = e.target.value.toUpperCase(); })} /></div>
      <p className="hint">Up to 11 characters. Messages also open with [{b.name}].</p></>}
  </div>;
}
