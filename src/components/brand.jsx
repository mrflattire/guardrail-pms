import { useApp } from '../store.jsx';
import { PLATFORM } from '../config.js';
import { monogram } from '../lib/brand.js';

// Agency logo, or a 2-letter monogram in the brand colour when no logo is uploaded.
export function BrandMark({ brand, size = 40, inv = false }) {
  const st = { width: size, height: size, fontSize: Math.round(size * 0.4) };
  return brand.logo
    ? <span className="bm" style={st}><img src={brand.logo} alt={brand.name + ' logo'} /></span>
    : <span className={'bm mono' + (inv ? ' inv' : '')} style={st} aria-label={brand.name}>{monogram(brand.name)}</span>;
}

// Document header: logo, name, TIN, address and accent bar. Fully agency-branded.
export function DocHeader() {
  const { s } = useApp(), b = s.brand, c = s.set, a = c.addr;
  return <>
    <div className="dh"><BrandMark brand={b} size={46} />
      <div><b>{b.name}</b><small>{c.co !== b.name ? 'Registered as ' + c.co + ' · ' : ''}URA TIN {c.tin}<br />{a.bp}, {a.st}, {a.sub}, {a.city}</small></div></div>
    <div className="bar" />
  </>;
}

// Not driven by brand settings and has no setting to hide it.
export const PoweredBy = () => <p className="pw">Verified digital ledger & QR receipt infrastructure powered by <b>{PLATFORM.name}</b>.</p>;

export function Msg({ text }) {
  const { s } = useApp();
  return <div className="msg"><b>[{s.brand.name}]</b> {text}</div>;
}
