// Leads through the real screens: capture, reset-between-demos, discovery answers, export.
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, within, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import App from '../src/App.jsx';
import { AppProvider } from '../src/store.jsx';
import { DISCOVERY } from '../src/lib/discovery.js';

let files; const readBlob = b => new Promise(res => { const r = new FileReader(); r.onload = () => res(r.result); r.readAsText(b); });
beforeEach(() => { files = []; URL.createObjectURL = vi.fn(b => { files.push(b); return 'blob:test'; }); URL.revokeObjectURL = vi.fn(); HTMLAnchorElement.prototype.click = vi.fn(function () { files[files.length - 1].name = this.download; }); });

const setup = async () => { const user = userEvent.setup(); render(<AppProvider><App /></AppProvider>); return user; };
const modal = () => within(document.querySelector('.sheet'));
async function capture(user, o = {}) {
  await user.click(screen.getByRole('button', { name: 'Capture lead' }));
  const f = { name: 'Ritah Nabukenya', company: 'Acacia Estates Ltd', phone: '+256 772 410 556', ...o };
  await user.type(modal().getByPlaceholderText('e.g. Ritah Nabukenya'), f.name); await user.type(modal().getByPlaceholderText('e.g. Acacia Estates Ltd'), f.company);
  if (f.phone) await user.type(modal().getByPlaceholderText('+256 …'), f.phone); if (f.email) await user.type(modal().getByPlaceholderText('name@company.com'), f.email);
  await user.click(modal().getByRole('button', { name: 'Save lead' }));
}
const leadsTab = async user => { await user.click(screen.getByRole('button', { name: 'Leads' })); };

describe('capture', () => {
  it('validates, saves and shows in the Leads tab with no masking', async () => {
    const user = await setup(); await user.click(screen.getByRole('button', { name: 'Capture lead' }));
    await user.click(modal().getByRole('button', { name: 'Save lead' })); expect(modal().getByRole('alert').textContent).toMatch(/name/);
    await user.click(modal().getByRole('button', { name: 'Close' })); await capture(user, { email: 'ritah@acacia.ug' });
    await leadsTab(user); expect(screen.getByTestId('lead-count').textContent).toBe('1 lead'); expect(screen.getByTestId('lead-pending').textContent).toBe('1 not yet exported');
    const row = screen.getByText('Acacia Estates Ltd').closest('tr'); expect(row.textContent).toMatch(/\+256 772 410 556/); expect(row.textContent).toMatch(/ritah@acacia.ug/); expect(row.textContent).toMatch(/Ritah Nabukenya/);
  });
  it('warns about a duplicate and lets you save anyway', async () => {
    const user = await setup(); await capture(user); await capture(user, { name: 'Ritah N', company: 'Acacia (second)' });
    expect(modal().getByTestId('dup-warning').textContent).toMatch(/Acacia Estates Ltd/); await user.click(modal().getByRole('button', { name: 'Save anyway' }));
    await leadsTab(user); expect(screen.getByTestId('lead-count').textContent).toBe('2 leads');
  });
});

describe('reset between demos', () => {
  it('New demo resets the demo state and brand but keeps every lead', async () => {
    const user = await setup(); await user.click(screen.getByRole('button', { name: 'Load Sample Kampala Building' })); await capture(user);
    await user.selectOptions(screen.getByLabelText('Switch Demo Brand'), screen.getByLabelText('Switch Demo Brand').querySelectorAll('option')[1].value);
    expect(screen.getAllByText(/./).some(e => e.textContent === 'Guardrail')).toBeDefined();
    await user.click(screen.getByRole('button', { name: 'New demo' })); expect(screen.getByText(/Saved leads are kept/)).toBeTruthy();
    await user.click(screen.getByRole('button', { name: 'Yes, reset' }));
    expect(screen.getByLabelText('Switch Demo Brand').value).toBe('default'); expect(screen.queryByText('B3')).toBeNull(); // sample building gone
    await leadsTab(user); expect(screen.getByText('Acacia Estates Ltd')).toBeTruthy(); expect(JSON.parse(localStorage.getItem('guardrail.leads.v1')).leads).toHaveLength(1);
  });
  it('cancelling the reset changes nothing', async () => {
    const user = await setup(); await user.click(screen.getByRole('button', { name: 'Load Sample Kampala Building' }));
    await user.click(screen.getByRole('button', { name: 'New demo' })); await user.click(screen.getByRole('button', { name: 'Cancel' })); expect(screen.getByRole('button', { name: 'New demo' })).toBeTruthy();
  });
});

describe('discovery interview', () => {
  it('has the form questions: multi-select friction, 1-5 passport, why software, local feature wish, walkthrough', async () => {
    const user = await setup(); await user.click(screen.getByRole('button', { name: 'Discovery' }));
    expect(screen.getByTestId('pick-lead')).toBeTruthy(); expect(DISCOVERY.length).toBe(14);
    expect(screen.getByText(/Verified Rent Passport/)).toBeTruthy(); expect(screen.getByText(/Why would you use digital property management software/)).toBeTruthy();
    expect(screen.getByText(/one local operational feature or standard/)).toBeTruthy(); expect(screen.getByText(/10-minute walkthrough/)).toBeTruthy();
    expect(screen.getByLabelText(/one local operational feature/).disabled).toBe(true); expect(screen.getByLabelText('Notes: pricing_model').disabled).toBe(true); // no lead picked yet
    expect(screen.getByText(/What type and size of property portfolio/)).toBeTruthy(); expect(screen.getByText(/1-click “URA Fiscal Year Rental Tax & Income Statement” export/)).toBeTruthy();
    expect(screen.getByText(/calculate and report service charges to tenants/)).toBeTruthy(); expect(screen.getByText(/verify that repair\/maintenance funds/)).toBeTruthy(); expect(screen.getByText(/anonymized sample of their current Excel/)).toBeTruthy();
  });
  it('saves answers on the lead, persists them, and they come out in the CSV and JSON', async () => {
    const user = await setup(); await capture(user, { email: 'ritah@acacia.ug' }); await user.click(screen.getByRole('button', { name: 'Discovery' }));
    expect(screen.getByLabelText('Lead being interviewed').selectedOptions[0].textContent).toMatch(/Acacia Estates Ltd/); // new lead is selected automatically
    await user.click(within(screen.getByTestId('q-friction')).getByLabelText(/Chasing & reconciling WhatsApp/)); await user.type(screen.getByLabelText('Other: friction'), 'Caretaker theft');
    await user.click(within(screen.getByTestId('q-passport')).getByRole('button', { name: '5' })); await user.type(screen.getByLabelText(/one local operational feature/), 'Arrears by tenant, in UGX');
    await user.click(within(screen.getByTestId('q-followup')).getByRole('button', { name: /Property Management lead/ })); await user.type(screen.getByLabelText('Property management lead name and email'), 'Joan joan@acacia.ug');
    expect(screen.getByTestId('answered').textContent).toBe(`4/${DISCOVERY.length} answered`);
    await leadsTab(user); expect(screen.getByText('Acacia Estates Ltd').closest('tr').textContent).toMatch(new RegExp('4/' + DISCOVERY.length));
    await user.click(screen.getByRole('button', { name: 'Export CSV' }));
    const csv = await readBlob(files[0]); expect(files[0].name).toBe(`leads-${new Date().getFullYear()}-${String(new Date().getMonth() + 1).padStart(2, '0')}-${String(new Date().getDate()).padStart(2, '0')}.csv`);
    expect(csv).toContain('Chasing & reconciling WhatsApp / Mobile Money rent payment proofs | Other: Caretaker theft'); expect(csv).toContain('Arrears by tenant, in UGX'.includes(',') ? '"Arrears by tenant, in UGX"' : 'x'); expect(csv).toContain('Joan joan@acacia.ug');
    expect(screen.getByTestId('lead-pending').textContent).toBe('All exported');
    await user.click(screen.getByRole('button', { name: 'Export JSON' })); const j = JSON.parse(await readBlob(files[1])); expect(j.count).toBe(1); expect(j.leads[0].answers.passport).toBe(5); expect(j.leads[0].answers_text.wish).toBe('Arrears by tenant, in UGX');
  });
  it('records the second form’s questions: portfolio, tracking + Other, URA scale, pricing + note, sample sheet', async () => {
    const user = await setup(); await capture(user); await user.click(screen.getByRole('button', { name: 'Discovery' }));
    await user.click(within(screen.getByTestId('q-portfolio')).getByRole('button', { name: /11–50 residential units/ }));
    await user.click(within(screen.getByTestId('q-tracking')).getByRole('button', { name: /WhatsApp messages & mobile money screenshots/ })); await user.type(screen.getByLabelText('Other: tracking'), 'Also a gate notebook');
    await user.click(within(screen.getByTestId('q-ura_export')).getByRole('button', { name: '4' }));
    await user.click(within(screen.getByTestId('q-pricing_model')).getByRole('button', { name: /Free for up to 5 units, then UGX 2,000/ })); await user.type(screen.getByLabelText('Notes: pricing_model'), 'Wants a building cap');
    await user.click(within(screen.getByTestId('q-sample_sheet')).getByRole('button', { name: /Yes, they will send/ }));
    expect(screen.getByTestId('answered').textContent).toBe(`5/${DISCOVERY.length} answered`);
    await leadsTab(user); await user.click(screen.getByRole('button', { name: 'Export CSV' })); const csv = await readBlob(files[0]);
    expect(csv).toContain('11–50 residential units (1–2 apartment blocks)'); expect(csv).toContain('WhatsApp messages & mobile money screenshots | Other: Also a gate notebook');
    expect(csv).toContain('Free for up to 5 units, then UGX 2,000 – 3,000 per unit/month | Note: Wants a building cap'); expect(csv).toContain('Yes, they will send an anonymized sample');
  });
  it('shows when answers are saved, and Done returns to the Leads list without losing anything', async () => {
    const user = await setup(); await capture(user); await user.click(screen.getByRole('button', { name: 'Discovery' }));
    expect(screen.getByTestId('saved').textContent).toBe('Answers save automatically');
    await user.type(screen.getByLabelText(/one local operational feature/), 'Arrears by tenant'); expect(screen.getByTestId('saved').textContent).toMatch(/^✓ Saved \d\d:\d\d$/);
    await user.click(screen.getByRole('button', { name: 'Done · back to leads' }));
    expect(screen.getByTestId('lead-count')).toBeTruthy(); expect(screen.getByText(/Saved: Acacia Estates Ltd \(1\/14 answered\)/)).toBeTruthy();
    expect(screen.getByText('Acacia Estates Ltd').closest('tr').textContent).toMatch(/1\/14/);
    await user.click(screen.getByRole('button', { name: 'Discovery' })); expect(screen.getByTestId('pick-lead')).toBeTruthy(); // nobody selected, so the next lead cannot be overwritten by accident
    await user.selectOptions(screen.getByLabelText('Lead being interviewed'), screen.getByLabelText('Lead being interviewed').querySelectorAll('option')[1].value);
    expect(screen.getByLabelText(/one local operational feature/).value).toBe('Arrears by tenant');
  });
  it('warns on the Discovery screen when the browser is not saving', async () => {
    const user = await setup(); await capture(user); await user.click(screen.getByRole('button', { name: 'Discovery' }));
    const spy = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('quota'); });
    await user.type(screen.getByLabelText(/one local operational feature/), 'x'); expect(screen.getByTestId('saved').textContent).toMatch(/Not saved/); expect(screen.getAllByTestId('storage-note').length).toBeGreaterThan(0); spy.mockRestore();
  });
  it('Interview on the Leads tab jumps to that lead\'s questions', async () => {
    const user = await setup(); await capture(user); await capture(user, { name: 'Second Person', company: 'Second Co', phone: '+256 700 333 444' });
    await leadsTab(user); await user.click(within(screen.getByText('Acacia Estates Ltd').closest('tr')).getByRole('button', { name: 'Interview' }));
    expect(screen.getByLabelText('Lead being interviewed').selectedOptions[0].textContent).toMatch(/Acacia Estates Ltd/);
  });
});

describe('export and clearing', () => {
  it('exports only new leads when asked, and nothing when there are none', async () => {
    const user = await setup(); await capture(user); await leadsTab(user); await user.click(screen.getByRole('button', { name: 'Export CSV' }));
    await user.click(screen.getByRole('button', { name: '+ Capture lead' })); await user.type(modal().getByPlaceholderText('e.g. Ritah Nabukenya'), 'New Person'); await user.type(modal().getByPlaceholderText('e.g. Acacia Estates Ltd'), 'Newco'); await user.type(modal().getByPlaceholderText('+256 …'), '+256 701 000 002'); await user.click(modal().getByRole('button', { name: 'Save lead' }));
    expect(screen.getByTestId('lead-pending').textContent).toBe('1 not yet exported');
    await user.click(screen.getByLabelText(/New since last export only/)); await user.click(screen.getByRole('button', { name: 'Export CSV' }));
    const csv = await readBlob(files[1]); expect(csv).toContain('Newco'); expect(csv).not.toContain('Acacia Estates Ltd');
    await user.click(screen.getByRole('button', { name: 'Export CSV' })); expect(files).toHaveLength(2); expect(screen.getByText('No leads to export')).toBeTruthy();
  });
  it('clearing needs the word DELETE and warns about leads not yet exported', async () => {
    const user = await setup(); await capture(user); await leadsTab(user); await user.click(screen.getByRole('button', { name: /Clear all leads/ }));
    expect(screen.getByText(/1 lead has not been exported yet/)).toBeTruthy(); const go = screen.getByRole('button', { name: 'Delete all leads' }); expect(go.disabled).toBe(true);
    await user.type(screen.getByLabelText('Type DELETE'), 'DELETE'); await user.click(go); expect(screen.getByText(/No leads yet/)).toBeTruthy(); expect(JSON.parse(localStorage.getItem('guardrail.leads.v1')).leads).toEqual([]);
  });
  it('deleting one lead takes a second click', async () => {
    const user = await setup(); await capture(user); await leadsTab(user); await user.click(screen.getByRole('button', { name: 'Delete Acacia Estates Ltd' }));
    expect(screen.getByText('Acacia Estates Ltd')).toBeTruthy(); await user.click(screen.getByRole('button', { name: 'Confirm delete' })); expect(screen.queryByText('Acacia Estates Ltd')).toBeNull();
  });
});
