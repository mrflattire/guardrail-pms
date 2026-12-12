// Demo leads: people and companies who showed interest. Kept in their OWN localStorage key, completely apart from the
// demo state, so "New demo" resets the app and never touches them. Export to CSV or JSON at the end of the day.
import { DISCOVERY } from './discovery.js';

export const LEADS_KEY = 'guardrail.leads.v1';
export const ROLES = ['Owner / landlord', 'Property manager', 'Agent / broker', 'Diaspora owner', 'Other'];
export const INTERESTS = ['Advance rent & deposits', 'Auto-Rent', 'Sponsor pay', 'White-label branding', 'Diaspora view', 'Verified Rent Passport', 'Service charge & water'];

const empty = () => ({ leads: [], activeId: null, ok: true });
let state = null; const subs = new Set();

function read() {
  try {
    const raw = localStorage.getItem(LEADS_KEY); if (!raw) return empty();
    const j = JSON.parse(raw);
    return { leads: Array.isArray(j.leads) ? j.leads : [], activeId: j.activeId || null, ok: true };
  } catch { return { ...empty(), ok: false }; }
}
const notify = () => subs.forEach(f => f());
function write(next) {
  let ok = true;
  try { localStorage.setItem(LEADS_KEY, JSON.stringify({ v: 1, leads: next.leads, activeId: next.activeId })); } catch { ok = false; }
  state = { ...next, ok }; notify();
}
// useSyncExternalStore plumbing
export const getLeadState = () => state || (state = read());
export const subscribeLeads = f => {
  subs.add(f);
  const onStorage = e => { if (e.key === LEADS_KEY || e.key === null) { state = read(); notify(); } }; // another tab changed it
  if (typeof window !== 'undefined') window.addEventListener('storage', onStorage);
  return () => { subs.delete(f); if (typeof window !== 'undefined') window.removeEventListener('storage', onStorage); };
};
export const reloadLeads = () => { state = read(); notify(); };

// ---- helpers ----
const digits = p => String(p || '').replace(/\D/g, '').slice(-9);
const mail = e => String(e || '').trim().toLowerCase();
export const findDuplicate = (f, leads = getLeadState().leads) => leads.find(l => (digits(f.phone).length >= 7 && digits(l.phone) === digits(f.phone)) || (mail(f.email) && mail(l.email) === mail(f.email)));
export const validateLead = f => {
  if (!String(f.name || '').trim()) return 'Enter the contact’s name';
  if (!String(f.company || '').trim()) return 'Enter the company or property name';
  if (!String(f.phone || '').trim() && !String(f.email || '').trim()) return 'Enter a phone number or an email';
  if (f.email && !/^\S+@\S+\.\S+$/.test(String(f.email).trim())) return 'That email doesn’t look right';
  return '';
};
const newId = () => 'L' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

// ---- changes ----
export function addLead(f) {
  const lead = { id: newId(), at: new Date().toISOString(), name: f.name.trim(), company: f.company.trim(), role: f.role || '', phone: String(f.phone || '').trim(), email: String(f.email || '').trim(),
    units: f.units === '' || f.units === undefined ? '' : Math.max(0, Math.round(+f.units) || 0), interests: f.interests || [], notes: String(f.notes || '').trim(), contactOk: !!f.contactOk,
    brand: f.brand || '', persona: f.persona || '', screen: f.screen || '', answers: {}, exportedAt: null };
  const s = getLeadState(); write({ leads: [...s.leads, lead], activeId: lead.id }); return lead;
}
export const updateLead = (id, patch) => { const s = getLeadState(); write({ ...s, leads: s.leads.map(l => (l.id === id ? { ...l, ...patch, savedAt: new Date().toISOString(), exportedAt: null } : l)) }); };
export const setAnswer = (id, qid, value) => { const s = getLeadState(); write({ ...s, leads: s.leads.map(l => (l.id === id ? { ...l, answers: { ...l.answers, [qid]: value }, savedAt: new Date().toISOString(), exportedAt: null } : l)) }); };
export const setActive = id => { const s = getLeadState(); write({ ...s, activeId: id }); };
export const removeLead = id => { const s = getLeadState(); write({ leads: s.leads.filter(l => l.id !== id), activeId: s.activeId === id ? null : s.activeId }); };
export const clearLeads = () => write(empty());
export const markExported = (ids, at = new Date().toISOString()) => { const s = getLeadState(), set = new Set(ids); write({ ...s, leads: s.leads.map(l => (set.has(l.id) ? { ...l, exportedAt: at } : l)) }); };
export const pending = (leads = getLeadState().leads) => leads.filter(l => !l.exportedAt);

// ---- answers as text ----
export const answerText = (l, q) => {
  const A = l.answers || {}, a = A[q.id], other = String(A[q.id + '_other'] || '').trim(), note = String(A[q.id + '_note'] || '').trim();
  if (q.type === 'multi') return [...(a || []), ...(other ? ['Other: ' + other] : [])].join(' | ');
  if (q.type === 'single') return [a, other && 'Other: ' + other, q.id === 'followup' && a && A.followup_contact, note && 'Note: ' + note].filter(Boolean).join(' | ');
  return a === undefined || a === null ? '' : String(a);
};
// Anything saved under a question id that no longer exists is kept in one spare column instead of being dropped
const KNOWN = new Set(DISCOVERY.flatMap(q => [q.id, q.id + '_other', q.id + '_note', q.id + '_contact', 'followup_contact']));
export const legacyAnswers = l => Object.entries(l.answers || {}).filter(([k, v]) => !KNOWN.has(k) && v !== '' && v !== undefined).map(([k, v]) => `${k}: ${Array.isArray(v) ? v.join('; ') : v}`).join(' | ');
export const answeredCount = l => DISCOVERY.filter(q => answerText(l, q) !== '').length;

// ---- CSV / JSON ----
// A cell starting with = + - @ can run as a formula in Excel, so it gets a leading apostrophe. Phone numbers (+256 …) and plain numbers are left alone.
const safe = v => (/^[=+\-@\t\r]/.test(v) && !/^[+-]?[\d\s().-]+$/.test(v) ? "'" + v : v);
export const cell = v => { const s = safe(v === undefined || v === null ? '' : String(v)); return /[",\r\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
export const COLS = [['id', 'id'], ['captured_at', 'at'], ['company', 'company'], ['contact_name', 'name'], ['role', 'role'], ['phone', 'phone'], ['email', 'email'], ['units', 'units'], ['interests', 'interests'], ['agreed_to_be_contacted', 'contactOk'], ['notes', 'notes'], ['demo_brand', 'brand'], ['demo_persona', 'persona'], ['demo_screen', 'screen'], ['exported_at', 'exportedAt']];
export function toCsv(leads) {
  const head = [...COLS.map(c => c[0]), ...DISCOVERY.map(q => 'q_' + q.short), 'q_other_saved_answers'];
  const rows = leads.map(l => [...COLS.map(([, k]) => (k === 'interests' ? (l.interests || []).join(' | ') : k === 'contactOk' ? (l.contactOk ? 'yes' : 'no') : l[k])), ...DISCOVERY.map(q => answerText(l, q)), legacyAnswers(l)]);
  return '\uFEFF' + [head, ...rows].map(r => r.map(cell).join(',')).join('\r\n') + '\r\n'; // BOM so Excel shows UTF-8 names correctly
}
export const toJson = (leads, now = new Date()) => JSON.stringify({ exported_at: now.toISOString(), count: leads.length, leads: leads.map(l => ({ ...l, answers_text: Object.fromEntries(DISCOVERY.map(q => [q.id, answerText(l, q)])) })) }, null, 2);
export const exportName = (ext, now = new Date()) => `leads-${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}.${ext}`;

export function downloadFile(name, mime, text) {
  const url = URL.createObjectURL(new Blob([text], { type: mime + ';charset=utf-8' })), a = document.createElement('a');
  a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 1000);
}
