// Leads engine: storage, duplicates, CSV/JSON safety.
import { describe, it, expect, vi } from 'vitest';
import { addLead, getLeadState, setAnswer, markExported, pending, removeLead, clearLeads, findDuplicate, validateLead, toCsv, toJson, cell, exportName, reloadLeads, LEADS_KEY, answeredCount } from '../src/lib/leads.js';
import { DISCOVERY } from '../src/lib/discovery.js';

const Q = id => DISCOVERY.find(q => q.id === id);
const base = { name: 'Ritah Nabukenya', company: 'Acacia Estates Ltd', phone: '+256 772 410 556', email: 'ritah@acacia.ug', role: 'Property manager', units: '40', interests: ['Auto-Rent'], contactOk: true };

describe('storage', () => {
  it('saves under its own key and survives a reload', () => {
    addLead(base); expect(JSON.parse(localStorage.getItem(LEADS_KEY)).leads).toHaveLength(1);
    reloadLeads(); expect(getLeadState().leads[0].company).toBe('Acacia Estates Ltd');
  });
  it('keeps working in memory and says so when the browser blocks storage', () => {
    const spy = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('quota'); });
    addLead(base); expect(getLeadState().ok).toBe(false); expect(getLeadState().leads).toHaveLength(1); spy.mockRestore();
    addLead({ ...base, name: 'B', company: 'Other', phone: '+256 700 111 222', email: 'b@x.ug' }); expect(getLeadState().ok).toBe(true);
  });
  it('treats corrupt stored data as empty, not a crash', () => { localStorage.setItem(LEADS_KEY, '{not json'); reloadLeads(); expect(getLeadState().leads).toEqual([]); });
  it('tracks what is not yet exported, and an edit makes a lead "new" again', () => {
    const l = addLead(base); expect(pending()).toHaveLength(1); markExported([l.id]); expect(pending()).toHaveLength(0);
    setAnswer(l.id, 'wish', 'Better arrears tracking'); expect(pending()).toHaveLength(1);
  });
  it('removes one lead and clears all', () => {
    const a = addLead(base), b = addLead({ ...base, company: 'B', phone: '+256 700 000 001', email: 'b@b.ug' });
    removeLead(a.id); expect(getLeadState().leads.map(l => l.id)).toEqual([b.id]); clearLeads(); expect(getLeadState().leads).toEqual([]);
  });
});

describe('validation and duplicates', () => {
  it('needs a name, a company and a phone or email', () => {
    expect(validateLead({ ...base, name: '' })).toMatch(/name/); expect(validateLead({ ...base, company: ' ' })).toMatch(/company/);
    expect(validateLead({ ...base, phone: '', email: '' })).toMatch(/phone number or an email/); expect(validateLead({ ...base, phone: '', email: 'nope' })).toMatch(/email/); expect(validateLead(base)).toBe('');
  });
  it('spots the same phone however it is written, or the same email in another case', () => {
    addLead(base);
    expect(findDuplicate({ phone: '0772410556' })).toBeTruthy(); expect(findDuplicate({ phone: '256772410556' })).toBeTruthy(); expect(findDuplicate({ email: 'RITAH@acacia.ug ' })).toBeTruthy();
    expect(findDuplicate({ phone: '+256 700 999 888', email: 'new@x.ug' })).toBeUndefined();
  });
});

describe('CSV', () => {
  it('starts with a UTF-8 marker, uses CRLF rows and has a header plus every discovery question', () => {
    addLead(base); const csv = toCsv(getLeadState().leads); expect(csv.charCodeAt(0)).toBe(0xFEFF);
    const [head, row] = csv.slice(1).split('\r\n'); expect(head).toMatch(/^id,captured_at,company,contact_name,role,phone,email,units/); DISCOVERY.forEach(q => expect(head).toContain('q_' + q.short)); expect(row).toContain('Acacia Estates Ltd');
  });
  it('escapes commas, quotes and line breaks', () => { expect(cell('Smith, "Jo"')).toBe('"Smith, ""Jo"""'); expect(cell('a\nb')).toBe('"a\nb"'); expect(cell('plain')).toBe('plain'); });
  it('neutralises spreadsheet formulas but leaves phone numbers and numbers alone', () => {
    expect(cell('=HYPERLINK("http://x")')).toMatch(/^"'=/); expect(cell('@SUM(A1)')).toBe("'@SUM(A1)"); expect(cell('-2+3')).toBe("'-2+3"); expect(cell('+cmd|calc')).toBe("'+cmd|calc");
    expect(cell('+256 772 410 556')).toBe('+256 772 410 556'); expect(cell('-5')).toBe('-5');
  });
  it('keeps non-ASCII names intact', () => { addLead({ ...base, name: 'Nakató Zoë' }); expect(toCsv(getLeadState().leads)).toContain('Nakató Zoë'); });
  it('flattens interview answers: multi-select with Other, scales, single + Other + note, walkthrough with contact', () => {
    const l = addLead(base), f = Q('friction').options;
    setAnswer(l.id, 'friction', [f[0], f[2]]); setAnswer(l.id, 'friction_other', 'Caretaker theft');
    setAnswer(l.id, 'passport', 5); setAnswer(l.id, 'ura_export', 4);
    setAnswer(l.id, 'tracking', Q('tracking').options[0]); setAnswer(l.id, 'tracking_other', 'Notebook at the gate');
    setAnswer(l.id, 'pricing_model', Q('pricing_model').options[1]); setAnswer(l.id, 'pricing_model_note', 'Wants a per-building cap');
    setAnswer(l.id, 'followup', Q('followup').options[1]); setAnswer(l.id, 'followup_contact', 'Joan, joan@acacia.ug');
    const csv = toCsv(getLeadState().leads), [head, row] = csv.slice(1).split('\r\n');
    expect(row).toContain(`${f[0]} | ${f[2]} | Other: Caretaker theft`);
    expect(row).toContain(`${Q('tracking').options[0]} | Other: Notebook at the gate`);
    expect(row).toContain(`${Q('pricing_model').options[1]} | Note: Wants a per-building cap`);
    expect(row).toContain('Joan, joan@acacia.ug'); expect(row).toContain(',5,'); expect(row).toContain(',4,');
    expect(answeredCount(getLeadState().leads[0])).toBe(6);
    expect(head).toContain('q_ura_export_1to5'); expect(head).toContain('q_pricing_preference');
  });
  it('keeps answers saved under a retired question id in one spare column instead of dropping them', () => {
    const l = addLead(base); setAnswer(l.id, 'service', 'Flat fee, tracked in a notebook'); setAnswer(l.id, 'wish', 'Arrears by tenant');
    const [head, row] = toCsv(getLeadState().leads).slice(1).split('\r\n'); expect(head.endsWith('q_other_saved_answers')).toBe(true); expect(row).toContain('service: Flat fee, tracked in a notebook');
  });
});

describe('the discovery question set', () => {
  it('covers both forms, with unique ids and CSV column names', () => {
    expect(DISCOVERY).toHaveLength(14); expect(new Set(DISCOVERY.map(q => q.id)).size).toBe(14); expect(new Set(DISCOVERY.map(q => q.short)).size).toBe(14);
    ['portfolio', 'tracking', 'friction', 'service_calc', 'utilities', 'verify_repairs', 'ura_export', 'passport', 'why', 'whatsapp', 'pricing_model', 'wish', 'sample_sheet', 'followup'].forEach(id => expect(Q(id), id).toBeTruthy());
  });
  it('has the second form’s answer options word for word', () => {
    expect(Q('portfolio').options).toHaveLength(5); expect(Q('tracking').options).toHaveLength(5); expect(Q('service_calc').options).toHaveLength(5);
    expect(Q('utilities').options).toHaveLength(4); expect(Q('verify_repairs').options).toHaveLength(4); expect(Q('pricing_model').options).toHaveLength(4);
    expect(Q('pricing_model').options[2]).toBe('A flat monthly building fee regardless of unit count (e.g., UGX 50,000–100,000/building)');
    expect(Q('friction').options[5]).toMatch(/URA tax filing/); expect(Q('tracking').other).toBe(true);
  });
  it('every choice question has options, and every scale runs 1 to 5', () => {
    DISCOVERY.filter(q => q.type === 'single' || q.type === 'multi').forEach(q => expect(q.options.length, q.id).toBeGreaterThan(1));
    DISCOVERY.filter(q => q.type === 'scale').forEach(q => { expect([q.min, q.max]).toEqual([1, 5]); expect(q.lo && q.hi).toBeTruthy(); });
  });
});

describe('JSON and file names', () => {
  it('wraps leads with the export time and count', () => {
    addLead(base); const j = JSON.parse(toJson(getLeadState().leads, new Date('2026-12-12T17:00:00Z')));
    expect(j.count).toBe(1); expect(j.exported_at).toBe('2026-12-12T17:00:00.000Z'); expect(j.leads[0].company).toBe('Acacia Estates Ltd'); expect(j.leads[0].answers_text.friction).toBe('');
  });
  it('names files by date', () => { expect(exportName('csv', new Date(2026, 11, 12))).toBe('leads-2026-12-12.csv'); expect(exportName('json', new Date(2027, 0, 5))).toBe('leads-2027-01-05.json'); });
});
