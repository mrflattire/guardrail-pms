// End-to-end through the real screens (jsdom): landlord assigns, tenant pays in advance, landlord records lump sums.
import { describe, it, expect } from 'vitest';
import { render, screen, within, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import App from '../src/App.jsx';
import { AppProvider } from '../src/store.jsx';

const setup = async () => {
  const user = userEvent.setup(); render(<AppProvider><App /></AppProvider>);
  await user.click(screen.getByRole('button', { name: 'Load Sample Kampala Building' }));
  return user;
};
const role = (user, name) => user.click(screen.getByRole('button', { name }));
const tenantOrder = async user => { await role(user, 'Tenant Portal'); await user.click(screen.getByRole('button', { name: 'My rent order' })); };
const tile = id => Array.from(document.querySelectorAll('.tile')).find(x => x.querySelector('b').textContent === id);
const text = id => screen.getByTestId(id).textContent;
const modal = () => within(document.querySelector('.sheet'));

// Landlord: assign A12 (vacant 1BR, rent 900,000) with the default 3 months + deposit
async function assignA12(user, tweak) {
  await user.click(screen.getByRole('button', { name: /^A12/ }));
  await user.click(modal().getByRole('button', { name: /Assign Tenant/ }));
  if (tweak) await tweak();
}
const submitAssign = async user => user.click(modal().getByRole('button', { name: /Assign & generate agreement/ }));

async function tenantAccount(user) {
  await user.click(modal().getByRole('button', { name: /Open as tenant/ }));
  await user.click(screen.getByRole('button', { name: 'Send verification code' }));
  await user.type(screen.getByPlaceholderText('4-digit code'), '4821'); await user.click(screen.getByRole('button', { name: 'Verify' }));
  await user.click(screen.getByRole('checkbox')); await user.click(screen.getByRole('button', { name: /Create my account/ }));
}

describe('move-in: 3 months advance + deposit', () => {
  it('Assign Tenant defaults to 3 months and shows advance rent, deposit and total separately', async () => {
    const user = await setup(); await assignA12(user);
    expect(text('movein-rent')).toBe('UGX 2,850,000'); expect(text('movein-dep')).toBe('UGX 900,000'); expect(text('movein-total')).toBe('UGX 3,750,000');
    expect(modal().getByTestId('movein-summary').textContent).toMatch(/Dec 2026 – Feb 2027 \(3 months\)/);
    expect(modal().getByTestId('movein-summary').textContent).toMatch(/paid to the landlord, not rent/);
    await user.click(modal().getByRole('button', { name: '6 months' })); expect(text('movein-total')).toBe('UGX 6,600,000');
    await user.click(modal().getByRole('button', { name: '1 month' })); expect(text('movein-total')).toBe('UGX 1,850,000');
    await user.click(modal().getByRole('button', { name: 'Custom' })); await user.clear(modal().getByLabelText('Custom months')); await user.type(modal().getByLabelText('Custom months'), '5');
    expect(text('movein-total')).toBe('UGX 5,650,000');
  });

  it('refuses a deposit above one month of rent', async () => {
    const user = await setup(); await assignA12(user);
    await user.clear(modal().getByLabelText('Security deposit')); await user.type(modal().getByLabelText('Security deposit'), '1500000');
    expect(modal().getByText(/capped at one month’s rent/, { selector: '.err' })).toBeTruthy();
    await submitAssign(user);
    expect(screen.getByRole('status').textContent).toMatch(/capped at one month/); expect(modal().queryByTestId('assigned-total')).toBeNull();
  });

  it('full path: assign, tenant pays the bundle, badge + month list + two receipts', async () => {
    const user = await setup(); await assignA12(user); await submitAssign(user);
    expect(text('assigned-total')).toBe('UGX 3,750,000');
    await tenantAccount(user);
    // the tenant sees the same bundle, with the deposit clearly marked
    expect(text('plan-total')).toBe('UGX 3,750,000'); expect(screen.getByTestId('plan').textContent).toMatch(/Total due at move-in/); expect(screen.getByTestId('plan').textContent).toMatch(/Security deposit/);
    expect(screen.getByTestId('dep-line').textContent).toMatch(/not rent/);
    await user.click(screen.getByRole('button', { name: /Send payment prompt · UGX 3,750,000/ }));
    await user.click(screen.getByRole('button', { name: 'Approve PIN' }));
    expect(screen.getAllByText(/PAID IN ADVANCE · next due 01 Mar 2027/, { selector: '.badge' }).length).toBeGreaterThanOrEqual(1);
    const months = screen.getByText('Your rent months').parentElement.textContent; expect(months).toMatch(/Dec 2026Paid/); expect(months).toMatch(/Jan 2027Paid in advance/); expect(months).toMatch(/Feb 2027Paid in advance/);
    expect(screen.getByTestId('dep-line').textContent).toMatch(/Paid/);
    // rent receipt first, deposit receipt separate
    await user.click(screen.getByRole('button', { name: 'View official QR receipt' }));
    expect(modal().getByText(/OFFICIAL RENT RECEIPT/)).toBeTruthy(); expect(document.querySelector('.docb').textContent).toMatch(/Dec 2026 – Feb 2027 \(3 months\)/); expect(document.querySelector('.docb').textContent).toMatch(/UGX 2,850,000/);
    await user.click(modal().getByRole('button', { name: 'View deposit receipt' }));
    const d = document.querySelector('.docb').textContent; expect(d).toMatch(/SECURITY DEPOSIT RECEIPT/); expect(d).toMatch(/not rent/); expect(d).toMatch(/UGX 900,000/);
  });
});

describe('tenant pays ahead mid-lease', () => {
  it('stepper previews months, total, periods and next due date; lease end stops it', async () => {
    const user = await setup(); await tenantOrder(user); // Sarah (B3), open order Nov 2026
    await user.click(screen.getByRole('button', { name: 'Auto-Rent' })); await user.click(screen.getByRole('button', { name: 'Pay now' }));
    expect(text('months-n')).toBe('1 month'); expect(text('plan-total')).toBe('UGX 1,350,000');
    await user.click(screen.getByRole('button', { name: 'More months' })); await user.click(screen.getByRole('button', { name: 'More months' }));
    expect(text('months-n')).toBe('3 months'); expect(text('plan-total')).toBe('UGX 4,050,000'); expect(text('plan-label')).toBe('Nov 2026 – Jan 2027 (3 months)');
    expect(screen.getByTestId('plan').textContent).toMatch(/01 Feb 2027/); expect(screen.getByTestId('plan').textContent).toMatch(/water is still billed monthly/i);
    await user.click(screen.getByRole('button', { name: '6' })); expect(text('plan-total')).toBe('UGX 1,350,000'.replace('1,350,000', '8,100,000'));
    for (let i = 0; i < 12; i++) { const b = screen.getByRole('button', { name: 'More months' }); if (b.disabled) break; await user.click(b); }
    expect(screen.getByRole('button', { name: 'More months' }).disabled).toBe(true); expect(text('plan-label')).toMatch(/Nov 2027/);
    await user.click(screen.getByRole('button', { name: /Preview the renewal year/ }));
    expect(screen.getByRole('button', { name: 'More months' }).disabled).toBe(false);
  });

  it('pays 4 months ahead after being paid up; reminders and Auto-Rent pause; fast-forward bills water only', async () => {
    const user = await setup(); await tenantOrder(user);
    // pay the open order first (1 month), then pay ahead
    await user.click(screen.getByRole('button', { name: /Send payment prompt/ })); await user.click(screen.getByRole('button', { name: 'Approve PIN' }));
    await user.click(screen.getByRole('button', { name: 'Pay more months in advance' }));
    await user.click(screen.getByRole('button', { name: 'Auto-Rent' }));
    for (let i = 0; i < 3; i++) await user.click(screen.getByRole('button', { name: 'More months' }));
    expect(text('months-n')).toBe('4 months'); expect(text('plan-label')).toBe('Dec 2026 – Mar 2027 (4 months)'); expect(text('plan-total')).toBe('UGX 5,400,000');
    await user.click(screen.getByRole('button', { name: /Authorise Auto-Rent and pay UGX 5,400,000 now/ })); await user.click(screen.getByRole('button', { name: 'Approve PIN' }));
    expect(screen.getByTestId('auto-paused').textContent).toMatch(/paused/); expect(screen.getByTestId('auto-paused').textContent).toMatch(/01 Apr 2027/);
    expect(screen.getAllByText(/PAID IN ADVANCE · next due 01 Apr 2027/, { selector: '.badge' }).length).toBeGreaterThanOrEqual(1);
    await user.click(screen.getByRole('button', { name: /Fast-forward to next month/ }));
    expect(screen.getByText('RENT PREPAID · WATER DUE')).toBeTruthy(); expect(screen.getAllByText('Paid in advance', { selector: '.badge' }).length).toBeGreaterThanOrEqual(3);
    expect(screen.queryByText(/Waiting for PIN approval/)).toBeNull(); // no Auto-Rent debit for a prepaid month
  });
});

describe('someone else pays', () => {
  it('sponsor picks the months on their own page and pays once', async () => {
    const user = await setup(); await tenantOrder(user);
    await user.click(screen.getByRole('button', { name: 'Someone else pays' }));
    await user.type(screen.getByPlaceholderText(/John Mukasa/), 'John Mukasa'); await user.type(screen.getByPlaceholderText('+256 …'), '+256 772 555 123');
    await user.click(screen.getByRole('button', { name: 'More months' })); expect(text('plan-total')).toBe('UGX 2,700,000');
    await user.click(screen.getByRole('button', { name: 'Create payment link' })); await user.click(screen.getByRole('button', { name: 'Open as sponsor' }));
    expect(text('months-n')).toBe('2 months');                                   // the tenant's suggestion carries over
    await user.click(screen.getByRole('button', { name: 'More months' })); expect(text('plan-total')).toBe('UGX 4,050,000');
    await user.click(screen.getByRole('button', { name: 'Send verification code' })); await user.type(screen.getByPlaceholderText('4-digit code'), '4821'); await user.click(screen.getByRole('button', { name: 'Verify' }));
    await user.click(screen.getByRole('button', { name: /Send payment prompt · UGX 4,050,000/ })); await user.click(screen.getByRole('button', { name: 'Approve PIN' }));
    expect(screen.getByText(/You paid UGX 4,050,000/).textContent).toMatch(/Nov 2026 – Jan 2027 \(3 months\)/);
  });
});

describe('landlord records a lump sum', () => {
  it('previews the allocation (open order, months, credit) and issues one consolidated receipt', async () => {
    const user = await setup(); await role(user, 'Owner / Manager'); await user.click(screen.getByRole('button', { name: 'Billing & Ledger' }));
    const row = screen.getByText('B3').closest('tr'); await user.click(within(row).getByRole('button', { name: 'Record Payment' }));
    const amt = modal().getByLabelText('Amount received'); await user.clear(amt); await user.type(amt, '4150000');
    const a = text('alloc'); expect(a).toMatch(/Nov 2026 · open order/); expect(a).toMatch(/Dec 2026 · paid in advance/); expect(a).toMatch(/Jan 2027 · paid in advance/); expect(a).toMatch(/Prepaid credit/);
    expect(text('alloc-note')).toMatch(/Allocates across Nov 2026 – Jan 2027 \(3 months\)/); expect(text('alloc-note')).toMatch(/01 Feb 2027/);
    await user.clear(amt); await user.type(amt, '1000000'); expect(modal().getByRole('alert').textContent).toMatch(/less than what is due now/);
    expect(modal().getByRole('button', { name: 'Issue Official QR Receipt' }).disabled).toBe(true);
    await user.clear(amt); await user.type(amt, '4150000'); await user.click(modal().getByRole('button', { name: 'Issue Official QR Receipt' }));
    const rc = document.querySelector('.docb').textContent; expect(rc).toMatch(/Nov 2026 – Jan 2027 \(3 months\)/); expect(rc).toMatch(/Prepaid credit/); expect(rc).toMatch(/UGX 100,000/);
  });

  it('shows advance received and prepaid credit on the dashboard, keeps "collected" to this month, and flags it in the cash-flow note', async () => {
    const user = await setup(); const col0 = screen.getByText('Collected this month').parentElement.querySelector('b').textContent;
    await user.click(screen.getByRole('button', { name: 'Billing & Ledger' }));
    const row = screen.getByText('B3').closest('tr'); await user.click(within(row).getByRole('button', { name: 'Record Payment' }));
    const amt = modal().getByLabelText('Amount received'); await user.clear(amt); await user.type(amt, '4150000'); await user.click(modal().getByRole('button', { name: 'Issue Official QR Receipt' })); await user.click(modal().getByRole('button', { name: 'Close' }));
    expect(screen.getByTestId('adv-note').textContent).toMatch(/2,700,000 was received in advance/);
    expect(within(screen.getByText('B3').closest('tr')).getAllByText(/Prepaid credit: UGX 100,000/).length).toBe(1);
    expect(within(screen.getByText('B3').closest('tr')).getByText(/PAID IN ADVANCE · next due 01 Feb 2027/)).toBeTruthy();
    await user.click(screen.getByRole('button', { name: 'Dashboard' }));
    expect(screen.getByTestId('kpi-adv').textContent).toMatch(/UGX 2,700,000 advance received/);
    const col1 = screen.getByText('Collected this month').parentElement.querySelector('b').textContent; expect(col1).not.toBe(col0); // this month's 1.35M is in; the 2.7M is not
    expect(parseInt(col1.replace(/\D/g, '')) - parseInt(col0.replace(/\D/g, ''))).toBe(1350000);
    await user.click(tile('B3')); expect(screen.getByTestId('unit-rent').textContent).toMatch(/Rent paid throughJan 2027/);
  });

  it('the unit grid says "Prepaid to <month>"', async () => {
    const user = await setup(); await user.click(screen.getByRole('button', { name: 'Billing & Ledger' }));
    const row = screen.getByText('A1').closest('tr'); await user.click(within(row).getByRole('button', { name: 'Record advance' }));
    const amt = modal().getByLabelText('Amount received'); await user.clear(amt); await user.type(amt, '1900000'); await user.click(modal().getByRole('button', { name: 'Issue Official QR Receipt' })); await user.click(modal().getByRole('button', { name: 'Close' }));
    await user.click(screen.getByRole('button', { name: 'Dashboard' })); expect(tile('A1').textContent).toMatch(/Prepaid to Jan 2027/);
  });
});
