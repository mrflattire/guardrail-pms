// Co-design discovery questions. Answers are stored on the lead being interviewed (lead.answers[id]).
// type: text | single (options) | multi (options) | scale (1-5). `other: true` adds an "Other…" box; `note: true` adds a notes box.
// Sources: the "Ugandan-priority property and rent management platform" form (TAS Ltd) and the earlier co-design form.
export const FOLLOWUP_PM = 'Yes, you can contact our Property Management lead (leave name/email below)';

export const DISCOVERY = [
  { id: 'portfolio', type: 'single', short: 'portfolio', note: true, q: 'What type and size of property portfolio do you currently manage?',
    options: ['1–10 residential units (individual owner / small manager)', '11–50 residential units (1–2 apartment blocks)', '51–200+ residential units (multiple apartment blocks)', 'Commercial arcade / plaza shops (individual stalls or shops)', 'Mixed portfolio (residential units + commercial shops)'] },
  { id: 'tracking', type: 'single', short: 'current_tracking', other: true, q: 'How does your team currently track rent invoices, arrears, and receipts?',
    options: ['Microsoft Excel / Google Sheets', 'Physical receipt books & exercise ledgers', 'WhatsApp messages & mobile money screenshots', 'QuickBooks / Tally / Xero', 'Dedicated property management software (please specify in “Other”)'] },
  { id: 'friction', type: 'multi', short: 'manual_friction', other: true,
    q: 'Which “last-mile” operational tasks still create the most manual friction for property managers and landlords in Kampala today? (tick all that apply)',
    options: ['Chasing & reconciling WhatsApp / Mobile Money rent payment proofs', 'Issuing compliant Section 24 receipts & tracking aged arrears', 'Reconciling shared NWSC water sub-meters & monthly service charges', 'Verifying site-caretaker repair quotes & petty-cash expenses', 'End-of-tenancy condition reports & security deposit reconciliations', 'Preparing income & expense statements for diaspora/remote owners or URA tax filing'] },
  { id: 'service_calc', type: 'single', short: 'service_charge_method', note: true,
    q: 'For buildings with shared operating costs (security, cleaning, lift/generator servicing, standby fuel, sinking funds), how do you currently calculate and report service charges to tenants?',
    options: ['Flat monthly fee per unit, no itemized budget or year-end reconciliation', 'Apportioned by floor area (sqm) or equal split, tracked manually', 'Full annual budget + year-end actual vs. budget reconciliation', 'Service charges are added to gross rent (not billed separately)', 'Tenant pushback over service charges is a major headache'] },
  { id: 'utilities', type: 'single', short: 'shared_utility_billing', note: true,
    q: 'Do your properties require monthly billing for shared NWSC water sub-meters, security, garbage, or generator fuel alongside base rent?',
    options: ['Yes, and calculating/chasing them every month is a major headache', 'Yes, we track them manually in Excel or paper books', 'Yes, but no one keeps track as long as they are manageable', 'No, tenants pay all utilities directly on separate meters'] },
  { id: 'verify_repairs', type: 'single', short: 'repair_fund_verification', note: true,
    q: 'How do you currently verify that repair/maintenance funds sent to site caretakers or technicians were spent properly?',
    options: ['We require before/after photos and hardware receipts before approving payment', 'We rely on trust / verbal confirmation and review totals at month-end', 'Our internal maintenance team handles everything directly', 'This is a major pain point — we need better photo & receipt controls'] },
  { id: 'ura_export', type: 'scale', short: 'ura_export_1to5', min: 1, max: 5, lo: 'Not very useful', hi: 'Would save us days every year',
    q: 'How helpful would a 1-click “URA Fiscal Year Rental Tax & Income Statement” export (plus a read-only link for your external accountant/auditor) be for your properties?' },
  { id: 'passport', type: 'scale', short: 'rent_passport_1to5', min: 1, max: 5, lo: 'Not very useful', hi: 'Game-changer for mortgage underwriting',
    q: 'How valuable would a standardized “24+-Month Verified Rent Passport” (QR-verified, landlord-confirmed monthly rent receipts) be in helping thin-file Ugandan tenants qualify for formal loans and home loans?' },
  { id: 'why', type: 'multi', short: 'why_software', other: true, q: 'Why would you use digital property management software?',
    options: ['Free software / ultra-low monthly cost per unit', 'Automated WhatsApp rent reminders & official QR receipts', 'Holding caretakers and property managers accountable & photo-verified maintenance logs', 'Better tenant screening & verified rental history'] },
  { id: 'whatsapp', type: 'text', short: 'whatsapp_pdf', q: 'Would your tenants prefer automated WhatsApp invoices and downloadable PDF receipts?' },
  { id: 'pricing_model', type: 'single', short: 'pricing_preference', note: true, q: 'Which pricing would work best for you, or how do you budget for property administration today?',
    options: ['Free for up to 5 units, then UGX 2,000 – 3,000 per unit/month', 'Free for up to 5 units, then UGX 4,000 – 5,000 per unit/month', 'A flat monthly building fee regardless of unit count (e.g., UGX 50,000–100,000/building)', 'I would only use it if it were 100% free'] },
  { id: 'wish', type: 'text', short: 'local_feature_wish', q: 'What is one local operational feature or standard you wish existing real estate software handled better in Uganda?' },
  { id: 'sample_sheet', type: 'single', short: 'sample_sheet_pilot', note: true,
    q: 'Would they share an anonymized sample of their current Excel rent/utility sheet in return for free priority pilot access?',
    options: ['Yes, they will send an anonymized sample', 'Maybe later, after seeing more', 'No, not at this stage'] },
  { id: 'followup', type: 'single', short: 'walkthrough', q: 'Would you or a team lead be open to a brief 10-minute walkthrough once we incorporate your suggestions in the shared mock-demo?',
    options: ['Yes, feel free to reach out to me', FOLLOWUP_PM, 'Happy to just share feedback via a reply to your email right now'] },
];
