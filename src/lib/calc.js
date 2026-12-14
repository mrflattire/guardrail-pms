import { SCC, scm, sqm } from './data.js';

export const UGX = n => 'UGX ' + Math.round(n).toLocaleString('en-US');
export const water = (u, s) => Math.max(0, u.cur - u.prev) * s.tariff;
// fx = amount already invoiced for the current (November) invoice; otherwise rent + service + metered water
export const garb = u => u.garb || 0;
// regular monthly charge: rent + recurring lines (service charge, garbage collection)
export const base = u => u.rent + u.svc + garb(u);
export const tot = (u, s) => (u.fx !== undefined ? u.fx : base(u) + water(u, s));
// the variable part of an invoice (water, adjustments)
export const extra = (u, s) => (u.status === 'paid' ? u.paid : tot(u, s)) - (u.pre ? 0 : base(u));
export const perOf = (u, s) => u.per || s.period;

// ---- pay-date scheduling (tenants settle into their own routine) ----
export const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export const parsePer = p => { const [m, y] = String(p).split(' '); return { mi: Math.max(0, MON.indexOf(m)), y: +y || 2026 }; };
export const lastDay = per => { const { mi, y } = parsePer(per); return new Date(y, mi + 1, 0).getDate(); };
export const nextPer = per => { const { mi, y } = parsePer(per); const d = new Date(y, mi + 1, 1); return MON[d.getMonth()] + ' ' + d.getFullYear(); };
export const ord = n => n + (n % 10 === 1 && n !== 11 ? 'st' : n % 10 === 2 && n !== 12 ? 'nd' : n % 10 === 3 && n !== 13 ? 'rd' : 'th');
export const leaseDay = u => Math.min(28, (u.ds ? +String(u.ds).slice(8, 10) : 1) || 1);
export const SCHED = [['start', 'On my due date'], ['last', 'Last day of the month'], ['day', 'A day I choose']];
export const payDate = (sch, u, per) => (sch.kind === 'last' ? lastDay(per) : sch.kind === 'day' ? Math.min(28, Math.max(1, +sch.day || 1)) : leaseDay(u)) + ' ' + per;
export const schedWords = (sch, u) => (sch.kind === 'last' ? 'the last day of each month' : `the ${ord(sch.kind === 'day' ? Math.min(28, Math.max(1, +sch.day || 1)) : leaseDay(u))} of each month`);
export const detectNetwork = ph => { const n = String(ph).replace(/\D/g, '').replace(/^256/, '').replace(/^0/, ''); return /^(70|75|74)/.test(n) ? 'Airtel Money' : 'MTN MoMo'; };
export const maskPhone = ph => { const d = String(ph).replace(/\s/g, ''); return d.length > 8 ? d.slice(0, 7) + '••••' + d.slice(-2) : d; };
export const occ = s => s.units.filter(u => u.t);
export const getU = (s, id) => s.units.find(u => u.id === id);
// the property a unit belongs to (falls back to the first property)
export const propOf = (s, unitId) => { const u = getU(s, unitId); return (u && s.props.find(p => p.id === u.pid)) || s.props[0] || { id: '', name: s.bld.name || 'Property' }; };

export const stats = (s, pid = 'all') => {
  const us = pid === 'all' ? s.units : s.units.filter(u => u.pid === pid), ids = new Set(us.map(u => u.id)), o = us.filter(u => u.t);
  const billed = o.reduce((a, u) => a + (u.status === 'paid' ? u.paid : tot(u, s)), 0);
  const col = o.filter(u => u.status === 'paid').reduce((a, u) => a + u.paid, 0);
  const ox = s.exp.filter(e => pid === 'all' || e.pid === pid).reduce((a, e) => a + e.amt, 0);
  const advs = o.flatMap(u => u.adv || []), adv = advs.reduce((a, x) => a + x.amt, 0), pcr = o.reduce((a, u) => a + (u.pc || 0), 0);
  return { n: us.length, o: o.length, billed, col, adv, advN: advs.length, pcr, out: billed - col, ox, noi: col - ox, tk: s.tix.filter(t => t.st !== 'Resolved' && (pid === 'all' || ids.has(t.unit))) };
};

export const dtl = u => u.status === 'paid' ? (u.adv && u.adv.length ? 'Prepaid to ' + u.adv[u.adv.length - 1].per : 'Paid ' + (u.pd || 'this month')) : u.pre && u.status === 'due' ? 'Rent prepaid · water due' : u.status === 'due' ? 'Due in ' + (u.due || 2) + ' days' : u.status === 'overdue' ? u.days + ' days overdue' : 'Vacant ' + (u.vac || 0) + ' days';

// ---- property scope (shared property selector) ----
export const curPf = (s, allowAll = true) => (s.props.some(p => p.id === s.pf) ? s.pf : allowAll ? 'all' : (s.props[0] && s.props[0].id));
export const inPf = (pid, pf) => pf === 'all' || pid === pf;
export const unitsIn = (s, pf) => (pf === 'all' ? s.units : s.units.filter(u => u.pid === pf));
export const expPid = (s, e) => e.pid || (s.props[0] && s.props[0].id);

// ---- service charge (one budget per property: s.sc[pid]) ----
export const scB = (s, pid) => s.sc[pid].b.reduce((a, x) => a + x, 0);
export const scUnits = (s, pid) => s.units.filter(u => u.pid === pid);
export const scAct = (i, s, pid) => i === 6 ? s.sc[pid].b[6] : s.sc[pid].base[i] + s.exp.filter(e => scm(e.c) === i && expPid(s, e) === pid).reduce((a, e) => a + e.amt, 0);
export const ratio = (u, s) => { const g = scUnits(s, u.pid); return s.sc[u.pid].meth === 'equal' ? 1 / g.length : sqm(u) / g.reduce((a, x) => a + sqm(x), 0); };
export const scShare = (u, s) => scB(s, u.pid) * ratio(u, s) / 12;
export const reconcile = (s, pid) => { const B = scB(s, pid), A = SCC.reduce((a, _, i) => a + scAct(i, s, pid), 0); return { B, A, v: B - A }; };

// ---- URA rental tax (indicative) ----
// Annualised owner cash flow: this month's collected rent and recorded building costs, times 12.
// Advance rent received for later months is kept out of it (shown separately in stats().adv).
export const cashFlow = s => {
  const st = stats(s), G = st.col * 12, E = st.ox * 12, N = G - E;
  return { st, G, E, N, margin: G > 0 ? N / G * 100 : null };
};

// ---- mutations (used inside mut(draft => ...)) ----
export const pay = (d, id, ref, no, by) => {
  const u = getU(d, id);
  u.status = 'paid'; u.pd = '24 Nov'; u.paid = tot(u, d); u.proof = false;
  d.rec.push({ no, unit: u.id, t: u.t, amt: u.paid, ref, period: u.per || d.period, by: by || null });
};
