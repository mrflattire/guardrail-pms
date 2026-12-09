// The money rules: schedule, waterfall, credit, deposit, lease cap. Pure logic, no UI.
import { describe, it, expect } from 'vitest';
import { initialState, sample } from '../src/lib/data.js';
import { getU, stats } from '../src/lib/calc.js';
import { plan, settle, defPo, rentAt, fixedAt, addPer, perFromDate, nextDueOf, depositCap } from '../src/lib/rent.js';
import { rollMonth, reqPush, approve } from '../src/lib/payflow.js';

const fresh = () => { const s = initialState(); sample(s); return s; };
// a new move-in on vacant A12: 900,000 rent + 30,000 service + 20,000 garbage = 950,000 a month
const moveIn = (s, extra = {}) => { const u = getU(s, 'A12'); Object.assign(u, { t: 'New Tenant', ph: '+256 700 000 111', ds: '2026-12-01', de: '2027-11-30', es: '5% annual renewal', status: 'due', per: 'Dec 2026', fx: 950000, dep: { amt: 900000, status: 'due' }, mi: true, mm: 3, ...extra }); return u; };
const paidUnit = s => getU(s, 'A1'); // sample unit, rent 900,000, already paid for Nov 2026

describe('rent schedule', () => {
  it('prices months 1-12 at the lease rent and 13-24 after the 5% escalation', () => {
    const u = { rent: 1200000, svc: 30000, garb: 20000, ds: '2026-12-01', de: '2027-11-30', es: '5% annual renewal' };
    expect(rentAt(u, 'Dec 2026')).toBe(1200000); expect(rentAt(u, 'Nov 2027')).toBe(1200000);
    expect(rentAt(u, 'Dec 2027')).toBe(1260000); expect(rentAt(u, 'Nov 2028')).toBe(1260000);
    expect(fixedAt(u, 'Dec 2027').total).toBe(1310000);
  });
  it('does not escalate when the lease says None', () => { expect(rentAt({ rent: 1000000, ds: '2026-12-01', es: 'None' }, 'Dec 2028')).toBe(1000000); });
  it('does period arithmetic across year ends', () => { expect(addPer('Nov 2026', 2)).toBe('Jan 2027'); expect(perFromDate('2027-03-15')).toBe('Mar 2027'); });
});

describe('move-in bundle: 3 months in advance + 1 month deposit', () => {
  it('defaults to 3 months and totals advance rent + deposit', () => {
    const s = fresh(), u = moveIn(s), p = plan(u, s, defPo(u));
    expect(p.n).toBe(3); expect(p.label).toBe('Dec 2026 – Feb 2027 (3 months)');
    expect(p.rent).toBe(3 * 950000); expect(p.dep).toBe(900000); expect(p.total).toBe(3750000); expect(p.nextDue).toBe('Mar 2027');
  });
  it('keeps 1, 6 and custom months selectable', () => {
    const s = fresh(), u = moveIn(s);
    expect(plan(u, s, { mode: 'months', months: 1 }).total).toBe(950000 + 900000);
    expect(plan(u, s, { mode: 'months', months: 6 }).total).toBe(6 * 950000 + 900000);
    expect(plan(u, s, { mode: 'months', months: 5 }).label).toBe('Dec 2026 – Apr 2027 (5 months)');
  });
  it('caps the deposit at one month of rent', () => { const s = fresh(), u = moveIn(s); expect(depositCap(u)).toBe(900000); });
  it('settles: one consolidated rent receipt, a separate deposit receipt, deposit never counted as rent', () => {
    const s = fresh(), u = moveIn(s), before = stats(s, 'all');
    const pl = settle(s, 'A12', defPo(u), 'MTN MoMo · TX1', 'RV-90001');
    expect(pl.total).toBe(3750000); expect(u.status).toBe('paid'); expect(u.paid).toBe(950000);
    expect(u.adv.map(a => a.per)).toEqual(['Jan 2027', 'Feb 2027']);
    const rent = s.rec.find(r => r.no === 'RV-90001'), dep = s.rec.find(r => r.kind === 'DEPOSIT');
    expect(rent.amt).toBe(2850000); expect(rent.period).toBe('Dec 2026 – Feb 2027 (3 months)'); expect(rent.covers).toEqual(['Dec 2026', 'Jan 2027', 'Feb 2027']);
    expect(dep.amt).toBe(900000); expect(dep.for).toBe('RV-90001'); expect(rent.dno).toBe(dep.no); expect(u.dep.status).toBe('paid');
    const after = stats(s, 'all');
    expect(after.col - before.col).toBe(950000);      // only this month's rent is "collected this month"
    expect(after.adv).toBe(1900000);                   // the two prepaid months are shown separately
    expect(nextDueOf(u, s)).toBe('01 Mar 2027');
  });
  it('does not take the deposit twice', () => {
    const s = fresh(), u = moveIn(s); settle(s, 'A12', defPo(u), 'r', 'RV-90001');
    expect(plan(u, s, { mode: 'months', months: 1 }).dep).toBe(0);
  });
});

describe('mid-lease advance (rolling prepaid credit waterfall)', () => {
  it('pays N months ahead from the first unpaid month and moves the next due date', () => {
    const s = fresh(), u = paidUnit(s), p = plan(u, s, { mode: 'months', months: 4 });
    expect(p.open).toBe(false); expect(p.label).toBe('Dec 2026 – Mar 2027 (4 months)'); expect(p.total).toBe(4 * 950000); expect(p.nextDue).toBe('Apr 2027');
    settle(s, 'A1', { mode: 'months', months: 4 }, 'ref', 'RV-90002');
    expect(u.adv.map(a => a.per)).toEqual(['Dec 2026', 'Jan 2027', 'Feb 2027', 'Mar 2027']); expect(nextDueOf(u, s)).toBe('01 Apr 2027');
    expect(u.paid).toBe(950000);                       // this month's paid amount is untouched
  });
  it('clears an open order first, then pre-settles the rest', () => {
    const s = fresh(), u = getU(s, 'B3'), p = plan(u, s, { mode: 'months', months: 3 });
    expect(p.open).toBe(true); expect(p.curAmt).toBe(1350000); expect(p.rows).toHaveLength(2); expect(p.covered[0]).toBe('Nov 2026');
    expect(p.total).toBe(1350000 + 2 * (u.rent + u.svc + u.garb));
  });
  it('lump sum: whole months, remainder kept as prepaid credit', () => {
    const s = fresh(), u = paidUnit(s), p = plan(u, s, { mode: 'lump', lump: 3000000 });
    expect(p.rows).toHaveLength(3); expect(p.credit).toBe(3000000 - 3 * 950000);
    settle(s, 'A1', { mode: 'lump', lump: 3000000 }, 'ref', 'RV-90003'); expect(u.pc).toBe(150000);
    expect(s.rec.find(r => r.no === 'RV-90003').credit).toBe(150000);
  });
  it('lump sum smaller than what is due is refused, as is one smaller than the deposit', () => {
    const s = fresh(), b3 = getU(s, 'B3');
    expect(plan(b3, s, { mode: 'lump', lump: 1000000 }).ok).toBe(false);
    const u = moveIn(s); expect(plan(u, s, { mode: 'lump', lump: 500000 }).err).toMatch(/deposit/i);
    expect(plan(u, s, { mode: 'lump', lump: 0 }).ok).toBe(false);
  });
  it('landlord can record a lump sum with or without the deposit', () => {
    const s = fresh(), u = moveIn(s);
    expect(plan(u, s, { mode: 'lump', lump: 3750000, incDep: true }).credit).toBe(0);
    const p = plan(u, s, { mode: 'lump', lump: 2850000, incDep: false }); expect(p.dep).toBe(0); expect(p.rows).toHaveLength(2);
  });
});

describe('lease-end cap and the renewal year', () => {
  it('stops at the lease end', () => {
    const s = fresh(), u = moveIn(s), p = plan(u, s, { mode: 'months', months: 24 });
    expect(p.n).toBe(12); expect(p.to).toBe('Nov 2027'); expect(p.maxMonths).toBe(12); expect(p.renewN).toBe(0);
  });
  it('previews the renewal year at the escalated price when asked', () => {
    const s = fresh(), u = moveIn(s, { rent: 1200000, fx: 1250000, dep: { amt: 1200000, status: 'due' } }), p = plan(u, s, { mode: 'months', months: 14, renew: true });
    expect(p.n).toBe(14); expect(p.renewN).toBe(2); expect(p.rows[12].rent).toBe(1260000); expect(p.rows[12].renewal).toBe(true);
    settle(s, 'A12', { mode: 'months', months: 14, renew: true }, 'r', 'RV-90004'); expect(u.rnw).toBe(2);
  });
  it('refuses to pay past a fully prepaid lease unless the renewal year is previewed', () => {
    const s = fresh(), u = moveIn(s); settle(s, 'A12', { mode: 'months', months: 12 }, 'r', 'RV-90005');
    expect(plan(u, s, { mode: 'months', months: 1 }).ok).toBe(false);
    expect(plan(u, s, { mode: 'months', months: 1, renew: true }).ok).toBe(true);
  });
});

describe('fast-forward: prepaid months', () => {
  it('a prepaid month bills only water, with no rent due', () => {
    const s = fresh(), u = paidUnit(s); settle(s, 'A1', { mode: 'months', months: 2 }, 'ref', 'RV-90006');
    rollMonth(s, 'A1');
    expect(u.per).toBe('Dec 2026'); expect(u.pre).toBeTruthy(); expect(u.status).toBe('due'); expect(u.fx).toBeLessThan(150000); expect(u.fx).toBeGreaterThan(0);
    expect(u.adv).toHaveLength(1);
  });
  it('after the prepaid months run out, rent bills normally again', () => {
    const s = fresh(), u = paidUnit(s); settle(s, 'A1', { mode: 'months', months: 1 }, 'ref', 'RV-90007');
    rollMonth(s, 'A1'); expect(u.pre).toBeTruthy();
    settle(s, 'A1', { mode: 'months', months: 1 }, 'ref', 'RV-90008'); // pays the water
    rollMonth(s, 'A1'); expect(u.pre).toBeUndefined(); expect(u.fx).toBeGreaterThan(950000);
  });
  it('prepaid credit comes off the next invoice', () => {
    const run = lump => { const s = fresh(), u = getU(s, 'B3'); settle(s, 'B3', { mode: 'lump', lump }, 'ref', 'RV-90009'); rollMonth(s, 'B3'); return u; };
    const plain = run(1350000), withCredit = run(1450000);          // 100,000 left over after the open order
    expect(withCredit.pc).toBeUndefined();                           // all of it used up on the next invoice
    expect(plain.fx - withCredit.fx).toBe(100000);
  });
  it('credit on a prepaid month is spent on the water bill first, and the rest carries on', () => {
    const s = fresh(), u = paidUnit(s); settle(s, 'A1', { mode: 'lump', lump: 1050000 }, 'ref', 'RV-90011'); expect(u.pc).toBe(100000);
    const water = (u.cur - u.prev) * s.tariff; rollMonth(s, 'A1');
    expect(u.pre).toBeTruthy(); expect(u.fx).toBe(0); expect(u.status).toBe('paid'); expect(u.pc).toBe(100000 - water);
  });
});

describe('payment rails carry the months', () => {
  it('a push for 3 months charges the plan total and applies it once approved', () => {
    const s = fresh(), u = moveIn(s), po = { mode: 'months', months: 3 };
    reqPush(s, 'A12', { phone: '+256 700 000 111', channel: 'MTN MoMo', po });
    expect(u.pay.amount).toBe(3750000); approve(s, 'A12');
    expect(u.status).toBe('paid'); expect(u.adv).toHaveLength(2); expect(u.pay).toBeNull();
  });
  it('a stale prompt (order changed meanwhile) is refused instead of applied', () => {
    const s = fresh(), u = moveIn(s); reqPush(s, 'A12', { phone: '+256 700', channel: 'MTN MoMo', po: { mode: 'months', months: 3 } });
    settle(s, 'A12', { mode: 'months', months: 1 }, 'cash', 'RV-90010'); // landlord records cash meanwhile
    u.pay.status = 'WAITING'; approve(s, 'A12'); expect(u.pay.status).toBe('FAILED'); expect(u.pay.reason).toBe('STALE');
    expect(s.rec.filter(r => r.kind === 'RENT' && r.unit === 'A12')).toHaveLength(1);
  });
});
