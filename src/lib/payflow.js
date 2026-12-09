// Simulated Phase 1 payment flow (front-end only). The shapes mirror the planned backend:
// orders -> u.pay (current attempt), mandates, delegations (sponsors), transactions (audit trail).
import { getU, tot, base, water, pay, perOf, nextPer } from './calc.js';

const rcNo = d => 'RV-' + (70001 + d.rec.length);
const SELF = u => ({ name: u.t, type: 'SELF' });
const addTx = (d, u, mode, status) => { const id = 'TX' + (1001 + d.txs.length); d.txs.push({ id, unit: u.id, mode, status, amount: u.pay ? u.pay.amount : tot(u, d), by: u.pay ? u.pay.by : SELF(u), at: 'just now' }); return id; };
const setTx = (d, id, status, reason) => { const t = d.txs.find(x => x.id === id); if (t) { t.status = status; if (reason) t.reason = reason; } };

// One-time prompt, now or on a date the tenant chose
export const reqPush = (d, id, o) => {
  const u = getU(d, id), by = o.by || SELF(u);
  u.pay = { kind: 'push', status: o.when ? 'SCHEDULED' : 'WAITING', phone: o.phone, channel: o.channel, amount: tot(u, d), by, payDate: o.when || null, attempt: 0 };
  u.pay.tx = addTx(d, u, by.type === 'SELF' ? 'ONE_TIME_PUSH' : 'SPONSOR_PUSH', o.when ? 'SCHEDULED' : 'PENDING');
};
export const dueNow = (d, id) => { const u = getU(d, id), p = u.pay; if (!p || p.status !== 'SCHEDULED') return; p.status = 'WAITING'; setTx(d, p.tx, 'PENDING'); };

// Auto-Rent: the first payment now, then every month. One authorisation.
export const reqMandate = (d, id, o) => {
  const u = getU(d, id), by = o.by || SELF(u), mid = 'MD' + (101 + d.mandates.length);
  d.mandates.push({ id: mid, unit: id, by, phone: o.phone, channel: o.channel, cap: o.cap, sched: o.sched, status: 'PENDING_AUTH' });
  u.pay = { kind: 'mandate', status: 'WAITING', phone: o.phone, channel: o.channel, amount: tot(u, d), by, cap: o.cap, sched: o.sched, mandate: mid, attempt: 0 };
  u.pay.tx = addTx(d, u, 'MANDATE_FIRST_CHARGE', 'PENDING');
};

// Someone else pays: the tenant creates a restricted link; the sponsor completes it on their own phone
export const reqSponsor = (d, id, del) => {
  const u = getU(d, id); d.delegations.push(del);
  u.pay = { kind: 'sponsor', status: 'AWAITING_SPONSOR', token: del.token, amount: tot(u, d), by: { name: del.name, type: 'SPONSOR', rel: del.rel } };
};
export const sponsorGo = (d, token, o) => {
  const del = d.delegations.find(x => x.token === token); del.status = 'ACCEPTED';
  const by = { name: del.name, type: 'SPONSOR', rel: del.rel };
  if (del.scope === 'RECURRING') reqMandate(d, del.unit, { phone: o.phone, channel: o.channel, cap: del.cap, sched: del.sched, by });
  else reqPush(d, del.unit, { phone: o.phone, channel: o.channel, by });
};
export const sponsorNo = (d, token) => {
  const del = d.delegations.find(x => x.token === token); del.status = 'DECLINED';
  const u = getU(d, del.unit); u.pay = { kind: 'sponsor', status: 'DECLINED', by: { name: del.name, type: 'SPONSOR', rel: del.rel }, amount: tot(u, d) };
};

// Telco outcomes (the demo's "simulate" buttons call these; in production they are webhooks)
export const approve = (d, id) => {
  const u = getU(d, id), p = u.pay; if (!p || p.status !== 'WAITING') return;
  pay(d, id, p.channel + ' · ' + p.tx, rcNo(d), p.by.type === 'SELF' ? null : p.by);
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
export const rollMonth = (d, id) => {
  const u = getU(d, id), per = nextPer(perOf(u, d));
  u.fx = Math.max(0, base(u) + water(u, d) - (u.cr || 0));
  u.prev = u.cur; u.cur = u.cur + 5 + (u.id.length % 4); u.cr = 0;
  Object.assign(u, { per, status: 'due', due: 3, paid: 0, proof: false }); delete u.pd; delete u.days;
  if (!u.auto) return;
  const a = u.auto, p = { kind: 'auto', amount: u.fx, by: a.by, phone: a.phone, channel: a.channel, cap: a.cap, sched: a.sched, attempt: 0 };
  if (u.fx > a.cap) { u.pay = { ...p, status: 'FAILED', reason: 'OVER_CAP' }; return; }
  u.pay = { ...p, status: 'WAITING' }; u.pay.tx = addTx(d, u, 'AUTO_DEBIT_PULL', 'PENDING');
};

// Sponsor taps "try again" after a failed attempt: the request goes back to "waiting for the sponsor"
export const sponsorRetry = (d, token) => {
  const del = d.delegations.find(x => x.token === token); del.status = 'PENDING';
  const u = getU(d, del.unit); u.pay = { kind: 'sponsor', status: 'AWAITING_SPONSOR', token, amount: tot(u, d), by: { name: del.name, type: 'SPONSOR', rel: del.rel } };
};
