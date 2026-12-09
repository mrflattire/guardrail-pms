// Rent schedule, payment plans and the prepaid-credit waterfall.
//
// Everything here is pure (no React, no state writes) except `settle`, which edits a draft inside mut().
// A payment is always "pay N months" or "pay this lump sum". It is applied oldest-first:
//   1. the security deposit (only at move-in, only if asked for)  -> paid to the landlord, never counted as rent
//   2. the open order (this month's rent + fixed lines + water)
//   3. the next months, priced from the lease's own schedule (fixed lines only: rent, service charge, garbage)
//   4. whatever is left (less than one month) stays as prepaid credit
// Variable water is NEVER prepaid: every month still bills the meter as consumed.
import { MON, parsePer, tot, perOf, nextPer, leaseDay, garb, getU } from './calc.js';

export const MAX_MONTHS = 24;

// ---- periods ("Dec 2026") as month numbers ----
export const perIdx = per => { const { mi, y } = parsePer(per); return y * 12 + mi; };
export const idxPer = i => MON[((i % 12) + 12) % 12] + ' ' + Math.floor(i / 12);
export const addPer = (per, n) => idxPer(perIdx(per) + n);
export const perFromDate = iso => MON[Math.max(0, (+String(iso).slice(5, 7) || 1) - 1)] + ' ' + (+String(iso).slice(0, 4) || 2026);
export const dueDate = (u, per) => String(leaseDay(u)).padStart(2, '0') + ' ' + per; // "01 Mar 2027"

// ---- the lease's own price schedule ----
export const leaseStart = u => u.ds || '2026-12-01';
export const leaseEnd = u => u.de || '2027-11-30';
export const lastLeasePer = u => perFromDate(leaseEnd(u));
const escRate = u => (/5%/.test(u.es === undefined ? '5% annual renewal' : u.es) ? 0.05 : 0);
export const leaseMonthNo = (u, per) => Math.max(1, perIdx(per) - perIdx(perFromDate(leaseStart(u))) + 1);
// Months 1-12 at the lease rent, 13-24 after the escalation, and so on
export const rentAt = (u, per) => Math.round(u.rent * Math.pow(1 + escRate(u), Math.floor((leaseMonthNo(u, per) - 1) / 12)));
export const fixedAt = (u, per) => { const rent = rentAt(u, per); return { rent, svc: u.svc, garb: garb(u), total: rent + u.svc + garb(u) }; };
export const isRenewal = (u, per) => perIdx(per) > perIdx(lastLeasePer(u));
export const depositCap = u => u.rent; // one month's rent
export const defPo = u => ({ mode: 'months', months: u.mi ? (u.mm || 3) : 1, lump: '', renew: false });

// ---- the plan: what a payment of N months (or a lump sum) does ----
export function plan(u, s, o = {}) {
  const open = u.status !== 'paid', cur = perOf(u, s);
  const depDue = !!(u.dep && u.dep.status === 'due'), dep = depDue && o.incDep !== false ? u.dep.amt : 0;
  const curAmt = open ? tot(u, s) : 0;
  const advs = u.adv || [], lastCovered = advs.length ? advs[advs.length - 1].per : cur, first = addPer(lastCovered, 1);
  const lim = perIdx(lastLeasePer(u)) + (o.renew ? 12 : 0);
  const room = Math.max(0, Math.min(MAX_MONTHS, lim - perIdx(first) + 1));
  const maxMonths = (open ? 1 : 0) + Math.min(room, MAX_MONTHS - (open ? 1 : 0));
  const rows = [], mk = i => { const per = addPer(first, i), f = fixedAt(u, per); return { per, ...f, amt: f.total, renewal: isRenewal(u, per) }; };
  const out = { open, cur, depDue, dep, curAmt, first, maxMonths, rows, credit: 0, ok: true, err: '' };
  let n;
  if (o.mode === 'lump' || (o.lump !== undefined && o.lump !== '' && o.mode !== 'months')) {
    const lump = Math.round(+o.lump || 0); let rem = lump;
    if (lump <= 0) return { ...out, ok: false, err: 'Enter the amount received', total: 0, n: 0, covered: [] };
    if (dep) { if (rem < dep) return { ...out, ok: false, err: 'The amount is less than the security deposit (UGX ' + dep.toLocaleString('en-US') + ')', total: lump, n: 0, covered: [] }; rem -= dep; }
    if (open) { if (rem < curAmt) return { ...out, ok: false, err: 'The amount is less than what is due now (UGX ' + curAmt.toLocaleString('en-US') + ')', total: lump, n: 0, covered: [] }; rem -= curAmt; }
    for (let i = 0; i < room; i++) { const r = mk(i); if (rem < r.amt) break; rows.push(r); rem -= r.amt; }
    out.credit = rem; out.total = lump; n = (open ? 1 : 0) + rows.length;
  } else {
    n = Math.max(1, Math.min(Math.round(+o.months || 1), maxMonths));
    if (maxMonths < 1) return { ...out, ok: false, err: 'Rent is already paid through the end of the lease', total: dep, n: 0, covered: [] };
    const nf = n - (open ? 1 : 0);
    for (let i = 0; i < nf; i++) rows.push(mk(i));
    out.total = dep + curAmt + rows.reduce((a, r) => a + r.amt, 0);
  }
  const covered = [...(open ? [cur] : []), ...rows.map(r => r.per)], from = covered[0] || first, to = covered.length ? covered[covered.length - 1] : lastCovered;
  return { ...out, n, covered, from, to, nextDue: addPer(to, 1), renewN: rows.filter(r => r.renewal).length, rent: out.total - dep,
    label: covered.length > 1 ? `${from} – ${to} (${covered.length} months)` : covered.length ? from : 'Prepaid credit' };
}
export const poAmt = (u, s, po) => plan(u, s, po || defPo(u)).total;

// ---- applying a payment (inside mut(draft => ...)) ----
// Returns the plan that was applied, or null if it could not be applied. One consolidated rent receipt is issued;
// a deposit, if included, gets its own separate receipt so it is never mistaken for rent.
export function settle(d, id, o, ref, no, by) {
  const u = getU(d, id), pl = plan(u, d, o || defPo(u));
  if (!pl.ok || pl.total <= 0) return null;
  const lines = [...(pl.open ? [{ per: pl.cur, amt: pl.curAmt, kind: 'order' }] : []), ...pl.rows.map(r => ({ per: r.per, amt: r.amt, kind: 'advance', renewal: r.renewal }))];
  if (pl.open) { u.paid = pl.curAmt; u.status = 'paid'; u.pd = '24 Nov'; }
  u.proof = false; delete u.proofPo;
  u.adv = [...(u.adv || []), ...pl.rows.map(r => ({ per: r.per, amt: r.amt, no, renewal: r.renewal }))];
  if (!u.adv.length) delete u.adv;
  u.pc = (u.pc || 0) + pl.credit; if (!u.pc) delete u.pc;
  if (pl.renewN) u.rnw = (u.rnw || 0) + pl.renewN;
  u.mi = false;
  const cash = pl.total - pl.dep;
  const rec = { no, kind: 'RENT', unit: u.id, t: u.t, amt: cash, ref, period: pl.label, months: pl.covered.length, covers: pl.covered, lines, credit: pl.credit, dep: pl.dep, by: by || null };
  d.rec.push(rec);
  if (pl.dep) {
    const dno = 'RV-' + (70001 + d.rec.length);
    u.dep = { ...u.dep, status: 'paid', no: dno }; rec.dno = dno;
    d.rec.push({ no: dno, kind: 'DEPOSIT', unit: u.id, t: u.t, amt: pl.dep, ref, period: 'Security deposit', for: no, by: by || null });
  }
  return pl;
}

// What the screens say about "paid through" and "next due"
export const nextDueOf = (u, s) => { const pt = u.adv && u.adv.length ? u.adv[u.adv.length - 1].per : u.status === 'paid' ? perOf(u, s) : null; return pt ? dueDate(u, nextPer(pt)) : dueDate(u, perOf(u, s)); };
export const monthRows = (u, s) => {
  const cur = perOf(u, s), r = [{ per: cur, tag: u.status === 'paid' ? (u.pre ? 'Paid in advance' : 'Paid') : u.pre ? 'Rent prepaid · water due' : 'Due', cls: u.status === 'paid' ? 'g' : 'a' }];
  (u.adv || []).forEach(a => r.push({ per: a.per, tag: a.renewal ? 'Paid in advance · renewal year' : 'Paid in advance', cls: 'g' }));
  return r;
};
