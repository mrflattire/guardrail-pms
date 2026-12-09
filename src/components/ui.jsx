import { UGX, stats, curPf, inPf, expPid } from '../lib/calc.js';
import { nextDueOf } from '../lib/rent.js';
import { useApp } from '../store.jsx';

const B = { paid: ['g','PAID & ACTIVE'], due: ['a','RENT DUE SOON'], overdue: ['r','OVERDUE'], vacant: ['n','VACANT'] };
export const StatusBadge = ({ u }) => {
  const { s } = useApp();
  if (u.status === 'paid' && u.adv && u.adv.length) return <span className="badge b-g">PAID IN ADVANCE · next due {nextDueOf(u, s)}</span>;
  if (u.status === 'due' && u.pre) return <span className="badge b-a">RENT PREPAID · WATER DUE</span>;
  return <span className={`badge b-${B[u.status][0]}`}>{B[u.status][1]}{u.status === 'overdue' ? ` ${u.days}d` : ''}</span>;
};
export const Var = ({ v }) => v >= 0 ? <span style={{ color: 'var(--green)' }}>+{UGX(v)}</span> : <span style={{ color: 'var(--red)' }}>−{UGX(-v)}</span>;
export const Empty = () => <div className="card"><h3>No building yet</h3><p className="lede">Add a property under Properties, or tap <b>Load Sample Kampala Building</b> in the header.</p></div>;
export const Pill = ({ on, onClick, children, cls = '' }) => <button className={`fp fl ${cls}`} aria-pressed={on} onClick={onClick}>{children}</button>;

export function Qr({ seed }) {
  let s = 0; for (const c of seed) s = (s * 31 + c.charCodeAt(0)) >>> 0;
  const r = [];
  for (let y = 0; y < 21; y++) for (let x = 0; x < 21; x++) {
    const f = (x < 7 && y < 7) || (x > 13 && y < 7) || (x < 7 && y > 13);
    s = (s * 1103515245 + 12345) >>> 0;
    if (f ? (x % 6 === 0 || y % 6 === 0 || (x % 6 > 1 && x % 6 < 5 && y % 6 > 1 && y % 6 < 5)) : (s >> 16) & 1) r.push(<rect key={x + '-' + y} x={x} y={y} width="1" height="1" />);
  }
  return <svg viewBox="0 0 21 21" width="100" height="100" fill="currentColor">{r}</svg>;
}

export function Stmt({ s }) {
  const pf = curPf(s), x = stats(s, pf), by = {};
  s.exp.filter(e => inPf(expPid(s, e), pf)).forEach(e => { by[e.c] = (by[e.c] || 0) + e.amt; });
  return (
    <table><tbody>
      <tr><td>Gross rent billed</td><td className="num">{UGX(x.billed)}</td></tr>
      <tr><td>Actual cash collected</td><td className="num">{UGX(x.col)}</td></tr>
      <tr><td>Arrears carried forward</td><td className="num">{UGX(x.out)}</td></tr>
      {Object.keys(by).map(k => <tr key={k}><td>Expense: {k}</td><td className="num">{UGX(by[k])}</td></tr>)}
      <tr><td><b>Net cash profit</b></td><td className="num"><b>{UGX(x.noi)}</b></td></tr>
    </tbody></table>
  );
}

// Payment-attempt state (and Auto-Rent) next to a unit's status
export const PayBadge = ({ u }) => {
  const p = u.pay, m = p && ({ WAITING: ['a', 'Waiting for PIN'], SCHEDULED: ['a', 'Scheduled ' + (p.payDate || '')], AWAITING_SPONSOR: ['a', 'Sponsor asked'], DECLINED: ['r', 'Sponsor declined'], RETRY: ['a', 'Retry scheduled'], FAILED: ['r', 'Payment failed'] }[p.status]);
  return <>{m && <> <span className={`badge b-${m[0]}`}>{m[1]}</span></>}{u.auto && <> <span className="badge b-g">Auto-Rent</span></>}
    {u.pc > 0 && <> <span className="badge b-g">Prepaid credit: {UGX(u.pc)}</span></>}
    {u.dep && <> <span className={`badge b-${u.dep.status === 'paid' ? 'n' : 'a'}`}>{u.dep.status === 'paid' ? 'Deposit held by landlord' : 'Deposit due'}</span></>}</>;
};
