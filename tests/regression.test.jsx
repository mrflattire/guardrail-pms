// Regression: everything built before advance rent still behaves the same for ordinary one-month payments.
import { describe, it, expect } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import App from '../src/App.jsx';
import { AppProvider } from '../src/store.jsx';
import { initialState, sample } from '../src/lib/data.js';
import { stats, getU } from '../src/lib/calc.js';

const setup = async () => { const user = userEvent.setup(); render(<AppProvider><App /></AppProvider>); await user.click(screen.getByRole('button', { name: 'Load Sample Kampala Building' })); return user; };
const modal = () => within(document.querySelector('.sheet'));
const tenantOrder = async user => { await user.click(screen.getByRole('button', { name: 'Tenant Portal' })); await user.click(screen.getByRole('button', { name: 'My rent order' })); };

describe('sample building numbers are unchanged', () => {
  it('24 units, 22 occupied, 28.6M billed, 25.9M collected, 2.7M outstanding, NOI 21.75M, no advance', () => {
    const s = initialState(); sample(s); const x = stats(s, 'all');
    expect(x.n).toBe(24); expect(x.o).toBe(22); expect(x.billed).toBe(28600000); expect(x.col).toBe(25900000); expect(x.out).toBe(2700000);
    expect(x.ox).toBe(4150000); expect(x.noi).toBe(21750000); expect(x.adv).toBe(0); expect(x.pcr).toBe(0);
  });
  it('the dashboard KPIs show no advance line when nobody paid ahead', async () => {
    await setup(); expect(screen.queryByTestId('kpi-adv')).toBeNull(); expect(screen.getByText('Collected this month').parentElement.textContent).toMatch(/25,900,000/);
  });
});

describe('ordinary one-month payments', () => {
  it('Pay now for one month: same amount as before, receipt says Nov 2026, no deposit, no advance', async () => {
    const user = await setup(); await tenantOrder(user);
    expect(screen.getByTestId('plan-total').textContent).toBe('UGX 1,350,000'); expect(screen.queryByTestId('dep-line')).toBeNull();
    await user.click(screen.getByRole('button', { name: /Send payment prompt · UGX 1,350,000/ })); await user.click(screen.getByRole('button', { name: 'Approve PIN' }));
    expect(screen.queryByText('Your rent months')).toBeNull(); expect(screen.getAllByText('PAID & ACTIVE').length).toBeGreaterThan(0);
    await user.click(screen.getByRole('button', { name: 'View official QR receipt' })); const d = document.querySelector('.docb').textContent;
    expect(d).toMatch(/Period: Nov 2026/); expect(d).not.toMatch(/advance/i); expect(screen.queryByRole('button', { name: 'View deposit receipt' })).toBeNull();
  });

  it('manual proof: tenant uploads, landlord reviews and confirms one month with the receipt', async () => {
    const user = await setup(); await tenantOrder(user);
    await user.click(screen.getByRole('button', { name: 'Pay another way' })); await user.click(screen.getByRole('button', { name: /I have paid UGX 1,350,000/ }));
    await user.click(modal().getByRole('button', { name: 'Submit for confirmation' }));
    expect(screen.getByText('Awaiting confirmation')).toBeTruthy();
    await user.click(screen.getByRole('button', { name: 'Owner / Manager' })); await user.click(screen.getByRole('button', { name: 'Dashboard' }));
    await user.click(screen.getByRole('button', { name: 'Review & confirm' }));
    expect(modal().getByLabelText('Amount received').value).toBe('1350000'); expect(modal().getByTestId('alloc').textContent).toMatch(/Nov 2026 · open order/);
    await user.click(modal().getByRole('button', { name: 'Confirm & Issue Official QR Receipt' }));
    const d = document.querySelector('.docb').textContent; expect(d).toMatch(/Period: Nov 2026/); expect(d).toMatch(/UGX 1,350,000/);
  });

  it('manual proof for several months pre-fills the landlord lump sum', async () => {
    const user = await setup(); await tenantOrder(user);
    await user.click(screen.getByRole('button', { name: 'Pay another way' }));
    await user.click(screen.getByRole('button', { name: 'More months' })); await user.click(screen.getByRole('button', { name: 'More months' }));
    await user.click(screen.getByRole('button', { name: /I have paid UGX 4,050,000/ })); await user.click(modal().getByRole('button', { name: 'Submit for confirmation' }));
    expect(screen.getByText(/for 3 months/)).toBeTruthy();
    await user.click(screen.getByRole('button', { name: 'Owner / Manager' })); await user.click(screen.getByRole('button', { name: 'Dashboard' })); await user.click(screen.getByRole('button', { name: 'Review & confirm' }));
    expect(modal().getByLabelText('Amount received').value).toBe('4050000'); expect(modal().getByTestId('alloc-note').textContent).toMatch(/Nov 2026 – Jan 2027 \(3 months\)/);
  });

  it('Auto-Rent for one month still works, and the monthly limit is checked against one month, not the advance', async () => {
    const user = await setup(); await tenantOrder(user);
    await user.click(screen.getByRole('button', { name: 'Auto-Rent' }));
    await user.click(screen.getByRole('button', { name: 'More months' })); await user.click(screen.getByRole('button', { name: 'More months' })); // 3 months = 4.05M, far above the 1.55M limit
    await user.click(screen.getByRole('button', { name: /Authorise Auto-Rent and pay UGX 4,050,000 now/ }));
    expect(screen.getByText(/Waiting for PIN approval/)).toBeTruthy();                                     // accepted: the limit is for monthly debits
    await user.click(screen.getByRole('button', { name: 'Approve PIN' }));
    expect(screen.getByText('Auto-Rent is on')).toBeTruthy();
  });

  it('a declined prompt leaves the order unpaid and offers another try', async () => {
    const user = await setup(); await tenantOrder(user);
    await user.click(screen.getByRole('button', { name: /Send payment prompt/ })); await user.click(screen.getByRole('button', { name: 'PIN declined' }));
    expect(screen.getByText('Payment failed')).toBeTruthy(); await user.click(screen.getByRole('button', { name: /Try again or choose another way/ }));
    expect(screen.getByText('How would you like to pay?')).toBeTruthy(); expect(getU).toBeTruthy();
  });
});

describe('Add tenant still works from the dashboard', () => {
  it('+ Add tenant lists vacant apartments and assigns one', async () => {
    const user = await setup(); await user.click(screen.getByRole('button', { name: '+ Add tenant' }));
    expect(modal().getByText('Add tenant')).toBeTruthy(); expect(modal().getByLabelText('Security deposit').value).toBe('900000'); // A12 is the first vacant 1BR
    await user.click(modal().getByRole('button', { name: /Assign & generate agreement/ })); expect(modal().getByText(/assigned to A12/)).toBeTruthy();
    expect(modal().getByTestId('assigned-total').textContent).toBe('UGX 3,750,000');
  });
  it('the Billing table shows deposit and move-in status for a new tenant', async () => {
    const user = await setup(); await user.click(screen.getByRole('button', { name: '+ Add tenant' })); await user.click(modal().getByRole('button', { name: /Assign & generate agreement/ })); await user.click(modal().getByRole('button', { name: 'Close' }));
    await user.click(screen.getByRole('button', { name: 'Billing & Ledger' })); expect(within(screen.getByText('A12').closest('tr')).getByText('Deposit due')).toBeTruthy();
  });
});

describe('Diaspora observer and tenant statement', () => {
  it('observer audit log labels deposit receipts, tenant statement lists them as not rent', async () => {
    const user = await setup(); await user.click(screen.getByRole('button', { name: '+ Add tenant' })); await user.click(modal().getByRole('button', { name: /Assign & generate agreement/ }));
    await user.click(modal().getByRole('button', { name: /Open as tenant/ }));
    await user.click(screen.getByRole('button', { name: 'Send verification code' })); await user.type(screen.getByPlaceholderText('4-digit code'), '4821'); await user.click(screen.getByRole('button', { name: 'Verify' })); await user.click(screen.getByRole('checkbox')); await user.click(screen.getByRole('button', { name: /Create my account/ }));
    await user.click(screen.getByRole('button', { name: /Send payment prompt/ })); await user.click(screen.getByRole('button', { name: 'Approve PIN' }));
    await user.click(screen.getByRole('button', { name: 'Statement & receipts' }));
    expect(screen.getByText(/Security deposit \(not rent\)/)).toBeTruthy(); expect(screen.getByTestId('rent-months').textContent).toMatch(/Jan 2027Paid in advance/);
    await user.click(screen.getByRole('button', { name: 'Diaspora Observer' })); await user.click(screen.getByRole('button', { name: 'Audit log' }));
    expect(screen.getByText(/Security deposit receipt .*\(held by landlord, not rent\)/)).toBeTruthy(); expect(screen.getByText(/Dec 2026 – Feb 2027 \(3 months\)/)).toBeTruthy();
  });
});

describe('move-out with money still held', () => {
  it('the vacate notice shows prepaid months and the deposit to settle per the lease', async () => {
    const user = await setup(); await user.click(screen.getByRole('button', { name: 'Billing & Ledger' }));
    await user.click(within(screen.getByText('A3').closest('tr')).getByRole('button', { name: 'Record advance' }));
    const amt = modal().getByLabelText('Amount received'); await user.clear(amt); await user.type(amt, '1900000'); await user.click(modal().getByRole('button', { name: 'Issue Official QR Receipt' })); await user.click(modal().getByRole('button', { name: 'Close' }));
    await user.click(screen.getByRole('button', { name: 'Tenants' })); // A3's lease ends in 25 days in the sample
    await user.click(within(screen.getByText('A3').closest('tr')).getByRole('button', { name: 'Log Vacate Notice' }));
    expect(screen.getByTestId('exit-A3').textContent).toMatch(/Prepaid through Jan 2027: refund per lease/);
  });
});

describe('Billing sidebar: owner net cash-flow summary', () => {
  const sidebar = () => document.querySelector('aside.bs');
  const open = async user => { await user.click(screen.getByRole('button', { name: 'Billing & Ledger' })); };

  it('shows the four annualized lines, with NOI in bold green', async () => {
    const user = await setup(); await open(user);
    const card = screen.getByTestId('cashflow'); expect(within(card).getByText('Owner net cash-flow summary')).toBeTruthy();
    expect(screen.getByTestId('cf-gross').textContent).toBe('UGX 310,800,000'); expect(screen.getByTestId('cf-costs').textContent).toBe('UGX 49,800,000');
    expect(screen.getByTestId('cf-noi').textContent).toBe('UGX 261,000,000'); expect(screen.getByTestId('cf-margin').textContent).toBe('84.0%');
    const noi = screen.getByTestId('cf-noi'); expect(noi.className).toContain('ok'); expect(noi.style.fontWeight).toBe('700');
    ['Gross Rental Income (Annualized)', 'Recorded Building Costs', 'Net Operating Cash-Flow (NOI)', 'Net Operating Margin'].forEach(l => expect(within(card).getByText(l)).toBeTruthy());
  });
  it('has no tax calculation and no Individual / Company toggle', async () => {
    const user = await setup(); await open(user); const side = within(sidebar());
    expect(side.queryByText(/Individual Owner/)).toBeNull(); expect(side.queryByText(/Company \(Ltd\)/)).toBeNull(); expect(side.queryByText(/Indicative/)).toBeNull();
    expect(side.queryByText(/rental tax/i)).toBeNull(); expect(side.queryByText(/12% ×/)).toBeNull(); expect(side.queryByText(/tax advisor|tax consultant|tax agent/i)).toBeNull();
    expect(side.queryByText(/URA Fiscal Year/)).toBeNull();
  });
  it('the only URA mention in the sidebar is the privacy promise, with the exact wording', async () => {
    const user = await setup(); await open(user);
    expect(sidebar().textContent.match(/URA/g)).toHaveLength(1);
    expect(screen.getByTestId('cf-privacy').textContent).toBe('Private owner ledger. Guardrail does not calculate, file, or share your financial records with URA or any third party—export clean statements anytime for your own private accountant.');
  });
  it('says Guardrail (the platform), not the white-label brand, in every brand', async () => {
    const user = await setup(); await open(user); const sel = screen.getByLabelText('Switch Demo Brand');
    await user.selectOptions(sel, sel.querySelectorAll('option')[1].value); await open(user);
    expect(screen.getByTestId('cf-privacy').textContent).toMatch(/^Private owner ledger\. Guardrail does not calculate, file, or share/);
  });
  it('keeps the Generate financial statements and Share with accountant cards around it', async () => {
    const user = await setup(); await open(user); const side = within(sidebar());
    expect(side.getByRole('button', { name: 'Generate financial statements' })).toBeTruthy(); expect(side.getByText('Share with accountant')).toBeTruthy(); expect(side.getByRole('button', { name: 'Create read-only accountant link' })).toBeTruthy();
    const heads = Array.from(sidebar().querySelectorAll('h3')).map(h => h.textContent); expect(heads).toEqual(['Financial statements', 'Owner net cash-flow summary', 'Share with accountant']);
  });
  it('follows the numbers: more rent collected moves the annualized figures and the margin', async () => {
    const user = await setup(); await open(user);
    const row = screen.getByText('B3').closest('tr'); await user.click(within(row).getByRole('button', { name: 'Record Payment' }));
    const amt = modal().getByLabelText('Amount received'); await user.clear(amt); await user.type(amt, '1350000'); await user.click(modal().getByRole('button', { name: 'Issue Official QR Receipt' })); await user.click(modal().getByRole('button', { name: 'Close' }));
    expect(screen.getByTestId('cf-gross').textContent).toBe('UGX ' + (310800000 + 1350000 * 12).toLocaleString('en-US'));
    const g = 310800000 + 1350000 * 12, n = g - 49800000; expect(screen.getByTestId('cf-margin').textContent).toBe((n / g * 100).toFixed(1) + '%');
  });
  it('shows a dash for the margin on an empty building instead of dividing by zero', async () => {
    const user = await setup(); await open(user); expect(screen.getByTestId('cf-margin').textContent).not.toMatch(/NaN|Infinity/);
    const { cashFlow } = await import('../src/lib/calc.js'); const s = initialState(); expect(cashFlow(s).margin).toBeNull();
  });
  it('the receipt column in the building-costs table is labelled View Receipt and does not wrap', async () => {
    const user = await setup(); await open(user);
    const btn = screen.getAllByRole('button', { name: 'View Receipt' })[0]; expect(btn).toBeTruthy(); expect(screen.queryByRole('button', { name: /View Expense/ })).toBeNull();
    expect(btn.closest('td').style.whiteSpace).toBe('nowrap'); await user.click(btn); expect(document.querySelector('.sheet')).toBeTruthy();
  });
  it('Settings no longer has an Owner type switch that drove the removed estimate', async () => {
    const user = await setup(); await user.click(screen.getByRole('button', { name: 'Settings' })); expect(screen.queryByText('Owner type')).toBeNull(); expect(screen.queryByText(/Drives the URA tax estimate/)).toBeNull();
  });
});
