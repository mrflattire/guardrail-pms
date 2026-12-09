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
