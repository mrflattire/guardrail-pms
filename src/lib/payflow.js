// Simulated Phase 1 payment flow (front-end only). The shapes mirror the planned backend:
// orders -> u.pay (current attempt), mandates, delegations (sponsors), transactions (audit trail).
import { getU, tot, water, perOf, nextPer } from './calc.js';
import { settle, plan, poAmt, defPo, fixedAt } from './rent.js';

const rcNo = d => 'RV-' + (70001 + d.rec.length);
const SELF = u => ({ name: u.t, type: 'SELF' });
const addTx = (d, u, mode, status) => { const id = 'TX' + (1001 + d.txs.length); d.txs.push({ id, unit: u.id, mode, status, amount: u.pay ? u.pay.amount : tot(u, d), months: u.pay && u.pay.po && u.pay.po.mode !== 'lump' ? u.pay.po.months : undefined, by: u.pay ? u.pay.by : SELF(u), at: 'just now' }); return id; };
const setTx = (d, id, status, reason) => { const t = d.txs.find(x => x.id === id); if (t) { t.status = status; if (reason) t.reason = reason; } };

// One-time prompt, now or on a date the tenant chose
export const reqPush = (d, id, o) => {
  const u = getU(d, id), by = o.by || SELF(u);
  const po = o.po || defPo(u);
  u.pay = { kind: 'push', status: o.when ? 'SCHEDULED' : 'WAITING', phone: o.phone, channel: o.channel, amount: poAmt(u, d, po), po, by, payDate: o.when || null, attempt: 0 };
  u.pay.tx = addTx(d, u, by.type === 'SELF' ? 'ONE_TIME_PUSH' : 'SPONSOR_PUSH', o.when ? 'SCHEDULED' : 'PENDING');
};
export const dueNow = (d, id) => { const u = getU(d, id), p = u.pay; if (!p || p.status !== 'SCHEDULED') return; p.status = 'WAITING'; setTx(d, p.tx, 'PENDING'); };

// Auto-Rent: the first payment now, then every month. One authorisation.
export const reqMandate = (d, id, o) => {
  const u = getU(d, id), by = o.by || SELF(u), mid = 'MD' + (101 + d.mandates.length);
  d.mandates.push({ id: mid, unit: id, by, phone: o.phone, channel: o.channel, cap: o.cap, sched: o.sched, status: 'PENDING_AUTH' });
  const po = o.po || defPo(u);
  u.pay = { kind: 'mandate', status: 'WAITING', phone: o.phone, channel: o.channel, amount: poAmt(u, d, po), po, by, cap: o.cap, sched: o.sched, mandate: mid, attempt: 0 };
  u.pay.tx = addTx(d, u, 'MANDATE_FIRST_CHARGE', 'PENDING');
};

// Someone else pays: the tenant creates a restricted link; the sponsor completes it on their own phone
export const reqSponsor = (d, id, del) => {
  const u = getU(d, id); d.delegations.push(del);
  u.pay = { kind: 'sponsor', status: 'AWAITING_SPONSOR', token: del.token, amount: poAmt(u, d, del.po), by: { name: del.name, type: 'SPONSOR', rel: del.rel } };
};
export const sponsorGo = (d, token, o) => {
  const del = d.delegations.find(x => x.token === token); del.status = 'ACCEPTED';
  const by = { name: del.name, type: 'SPONSOR', rel: del.rel };
  const po = o.po || del.po;
  if (del.scope === 'RECURRING') reqMandate(d, del.unit, { phone: o.phone, channel: o.channel, cap: del.cap, sched: del.sched, by, po });
  else reqPush(d, del.unit, { phone: o.phone, channel: o.channel, by, po });
};
export const sponsorNo = (d, token) => {
  const del = d.delegations.find(x => x.token === token); del.status = 'DECLINED';
  const u = getU(d, del.unit); u.pay = { kind: 'sponsor', status: 'DECLINED', by: { name: del.name, type: 'SPONSOR', rel: del.rel }, amount: poAmt(u, d, del.po) };
};

// Telco outcomes (the demo's "simulate" buttons call these; in production they are webhooks)
export const approve = (d, id) => {
  const u = getU(d, id), p = u.pay; if (!p || p.status !== 'WAITING') return;
  const po = p.po || { mode: 'months', months: 1 };
  // the order may have changed while the prompt was open (e.g. the landlord recorded a payment): never apply a stale amount
  if (plan(u, d, po).total !== p.amount) { setTx(d, p.tx, 'FAILED', 'STALE'); u.pay = { ...p, status: 'FAILED', reason: 'STALE' }; return; }
  settle(d, id, po, p.channel + ' · ' + p.tx, rcNo(d), p.by.type === 'SELF' ? null : p.by);
  setTx(d, p.tx, 'SUCCEEDED');
  if (p.kind === 'mandate') { const m = d.mandates.find(x => x.id === p.mandate); m.status = 'ACTIVE'; u.auto = { mandate: m.id, cap: m.cap, sched: m.sched, by: m.by, phone: m.phone, channel: m.channel }; }
  u.pay = null;
};
export const decline = (d, id, reason) => {
  const u = getU(d, id), p = u.pay; if (!p || p.status !== 'WAITING') return;
  setTx(d, p.tx, 'FAILED', reason);
  if (p.kind === 'mandate') { const m = d.mandates.find(x => x.id === p.mandate); if (m) m.status = 'DECLINED'; }
  if (p.kind === 'auto' && reason === 'INSUFFICIENT_FUNDS' && p.attempt < 2) { u.pay = { ...p, status: 'RETRY', reason, attempt: p.attempt + 1 }; return; }
  u.pay = { ...p, status: 'FAILED', reason };
  if (p.kind === 'auto') { u.status = 'overdue'; u.days = 1; }
};
export const retryNow = (d, id) => { const u = getU(d, id), p = u.pay; if (!p || p.status !== 'RETRY') return; u.pay = { ...p, status: 'WAITING' }; u.pay.tx = addTx(d, u, 'AUTO_DEBIT_PULL', 'PENDING'); };
export const clearPay = (d, id) => {
  const u = getU(d, id), p = u.pay;
  if (p && p.tx) setTx(d, p.tx, 'CANCELLED');
  if (p && p.mandate) { const m = d.mandates.find(x => x.id === p.mandate); if (m) m.status = 'CANCELLED'; }
  u.pay = null;
};
export const stopAuto = (d, id) => { const u = getU(d, id); if (u.auto) { const m = d.mandates.find(x => x.id === u.auto.mandate); if (m) m.status = 'REVOKED'; delete u.auto; } };

// DEMO ONLY: jump to next month. Bills this month's water and any year-end credit, then Auto-Rent tries to debit.
// A month that was paid in advance bills only the water: no rent, no rent reminder and no Auto-Rent debit.
export const rollMonth = (d, id) => {
  const u = getU(d, id), per = nextPer(perOf(u, d)), adv = u.adv && u.adv.length ? u.adv.shift() : null;
  if (u.adv && !u.adv.length) delete u.adv;
  const need = Math.max(0, (adv ? 0 : fixedAt(u, per).total) + water(u, d) - (u.cr || 0)), pc = u.pc || 0;
  u.fx = Math.max(0, need - pc); u.pc = Math.max(0, pc - need); if (!u.pc) delete u.pc;
  if (adv) u.pre = { amt: adv.amt, no: adv.no, renewal: !!adv.renewal }; else delete u.pre;
  u.prev = u.cur; u.cur = u.cur + 5 + (u.id.length % 4); u.cr = 0;
  Object.assign(u, { per, status: 'due', due: 3, paid: 0, proof: false }); delete u.pd; delete u.days;
  if (u.fx === 0) { u.status = 'paid'; u.pd = 'covered by credit'; }
  if (!u.auto || adv || u.fx === 0) return;
  const a = u.auto, p = { kind: 'auto', amount: u.fx, po: { mode: 'months', months: 1 }, by: a.by, phone: a.phone, channel: a.channel, cap: a.cap, sched: a.sched, attempt: 0 };
  if (u.fx > a.cap) { u.pay = { ...p, status: 'FAILED', reason: 'OVER_CAP' }; return; }
  u.pay = { ...p, status: 'WAITING' }; u.pay.tx = addTx(d, u, 'AUTO_DEBIT_PULL', 'PENDING');
};

// Sponsor taps "try again" after a failed attempt: the request goes back to "waiting for the sponsor"
export const sponsorRetry = (d, token) => {
  const del = d.delegations.find(x => x.token === token); del.status = 'PENDING';
  const u = getU(d, del.unit); u.pay = { kind: 'sponsor', status: 'AWAITING_SPONSOR', token, amount: poAmt(u, d, del.po), by: { name: del.name, type: 'SPONSOR', rel: del.rel } };
};
