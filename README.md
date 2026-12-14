# Guardrail PMS

Property & apartment management demo for Kampala owners, caretakers, tenants and diaspora owners.
Vite + React 18, plain CSS, light theme only. No UI library and no CSS framework.

## Run it

```bash
npm install
npm run dev      # http://localhost:5173
npm run build    # production build in dist/
```

Use the dark **demo bar** at the top:

- **Owner / Manager, Caretaker, Tenant Portal, Diaspora Observer**: switch persona.
- **Switch Demo Brand**: re-skins the whole app live (three fictional agencies).
- **Load Sample Kampala Building**: fills the app with realistic data (24 units, UGX 28.6M billed, 25.9M collected).

## Automatic white-label branding

The whole look comes from one object, `s.brand = { name, color, logo }`.

```
src/lib/brand.js           colour maths, contrast safety, monogram, portal slug, localStorage
src/lib/logo.js            logo upload: PNG/JPG/WebP only, real-bytes check, resized to 256px
src/components/brand.jsx   BrandMark (logo or monogram), DocHeader, PoweredBy, Msg
src/components/BrandEditor.jsx   shared by onboarding and Settings → Brand Appearance
```

- `applyTheme(color)` sets CSS variables (`--brand`, `--brand-2`, `--on-brand`, `--accent-text`, `--bg`, `--line`).
  Text on brand colours flips between white and near-black so it stays readable (tested on all five presets).
  Status colours (paid / due / overdue) never change.
- No logo? A 2-letter monogram (`KH`) is generated in the brand colour.
- The portal link is derived from the name (`kampalaheights.guardrail.ug`). Reserved names are suffixed.
- The brand is saved in `localStorage` and restored on reload.
- Brand shows in: the header (all roles), invoices, QR receipts, and every WhatsApp/SMS preview (`[Brand Name] …`).
- **Powered by Guardrail** and the issuer details block on receipts are fixed components. No setting hides them.
- Rename the product or domain in one place: `src/config.js`.

## Structure

```
src/
  main.jsx  App.jsx  store.jsx  config.js  styles.css
  lib/        data.js (state + sample data) · calc.js (all money maths) · rent.js (schedule, payment plan, waterfall) · payflow.js · brand.js · logo.js
  components/ ui.jsx · brand.jsx · BrandEditor.jsx · modals.jsx · MeterTable.jsx
  screens/    one file per screen (Observer.jsx holds the read-only gallery and audit log)
```

State is one tree. Read it with `const { s, mut, say, setModal } = useApp()` and change it with
`mut(draft => { draft.units[0].status = 'paid'; })`. Totals are always derived in `lib/calc.js`.

## Multiple properties

- `s.props` holds the portfolio; every unit and expense carries a `pid`. Unit IDs stay unique across the portfolio
  (the first property keeps plain IDs like `A1`, later ones get a prefix like `MP-A1`).
- One shared selector (`components/PropertyPicker.jsx`, pills up to 4 properties, a dropdown beyond that) drives the
  Dashboard, Tenants, Billing, Maintenance, Reports and Service charge. **+ Add property** on the dashboard opens the
  same form as the Properties tab.
- The Billing sidebar's owner net cash-flow summary stays portfolio-wide on purpose (it is the owner's total position). Statements follow the selection.
  It shows annualized gross rent, recorded building costs, NOI and margin only. There is no tax calculation, and the app files nothing with URA or anyone else.
- Service charge budgets are per property (`s.sc[pid]`). A new property starts with the standard 7 lines + sinking fund
  scaled to its size; commercial arcades default to the floor-area split.

## Add tenant, share, and pay (rent order)

- **+ Add tenant** (dashboard) and clicking a vacant apartment open the same form. Add tenant adds a property and apartment picker.
  The rent is confirmed (prefilled from the unit, editable) and the first payment is shown.
- Recurring charges are separate lines: **rent, service charge, garbage collection** (plus water and credits as their own lines).
- After assigning, **Share** / **WhatsApp** / **Copy link** send a single-use invite. The tenant verifies their phone (demo code `4821`)
  and lands on **My rent order**.
- The tenant chooses how to pay:
  - **Pay now**: a payment prompt to their phone, now or on a date they pick (their due date, the last day of the month, or any day 1 to 28).
  - **Auto-Rent**: authorise once; the first payment is taken now, then every month on their chosen routine, up to a limit they set
    (default: monthly total + 15%). A 48-hour reminder precedes each debit; failures retry at +24h and +48h, then the unit is flagged overdue.
  - **Someone else pays**: a restricted link for a relative, employer or sponsor, for one payment or for Auto-Rent. The sponsor verifies their
    own phone and sees only a payment summary (no lease, tickets or history). Receipts say "Paid by" and go to the payer and the tenant.
  - **Pay another way**: today's manual route (MoMo code or bank, then upload proof for the landlord to confirm).
- **Phase 1 preview.** The first three are **simulated** and labelled so on screen. `components/payui.jsx` has a "Demo only" telco panel
  (approve PIN, insufficient funds, declined) and the tenant view has "Fast-forward to next month". No money moves.

### Where the real payments plug in

All simulated behaviour lives in `src/lib/payflow.js`. State uses the planned backend's vocabulary: `u.pay` (current attempt),
`s.mandates`, `s.delegations` (sponsor links), `s.txs` (transaction log). To go live, replace `reqPush / reqMandate / sponsorGo`
with calls to a payment adapter, and replace `approve / decline` with signed webhooks. Production requirements to carry into the SoW:
long random invite and sponsor tokens (stored hashed), prompts only to an OTP-verified number with rate limits, whole-shilling integers,
an append-only ledger, webhook amount checks, and written confirmation of the licensing position with Bank of Uganda counsel.

## Advance rent, move-in bundle and deposit

Anyone can pay **any number of months** (1 to 24, up to the lease end): at move-in, mid-lease, by the tenant, by a sponsor, or recorded by the landlord.
All the rules live in `src/lib/rent.js` (pure functions, covered by `tests/rent.test.js`).

- **Move-in bundle.** Assign Tenant defaults to **3 months advance rent + a 1-month security deposit** (the Kampala standard).
  1, 6 and Custom months stay selectable. The deposit is editable but **capped at one month's rent** (Section 30(2)).
  A summary shows advance rent, deposit and **Total due at move-in** as separate lines.
- **Deposit.** For now it goes **to the landlord** like any payment, clearly marked as the deposit, with its **own receipt** ("Security deposit receipt",
  "not rent"). It is never counted in collected rent or NOI. No escrow or holding in this demo.
- **Advance covers all fixed lines**: rent + service charge + garbage. Variable NWSC water is never prepaid; every month still bills the meter.
- **Rent schedule, not a flat rate.** `rentAt(u, period)` prices each month from the lease (months 1 to 12 at the lease rent, 13 to 24 after the 5% escalation).
  A payment sums the exact scheduled months it covers.
- **The waterfall** (`plan()` / `settle()`): the deposit (if included), then the open order, then whole future months, then any remainder (under one month)
  stays as **prepaid credit** and comes off the next invoice. One consolidated rent receipt lists every period covered.
- **Lease-end cap.** The stepper stops at the lease end. A "Preview the renewal year (+5%)" link lifts the cap; those months are priced at the Year 2 rate,
  labelled "renewal year", and the dashboard asks the landlord to confirm the renewal (60 days' notice, Section 21).
- **What changes on screen.** A green **PAID IN ADVANCE · next due 01 Mar 2027** badge, "Prepaid to Feb 2027" on the unit grid, a month list on the
  tenant's rent order and statement, a **Prepaid credit** pill for odd amounts, and an "advance received" line under "Collected this month"
  (this month's rent and advance cash are kept apart). Rent reminders and Auto-Rent debits pause for prepaid months; "Fast-forward" shows a prepaid month billing only water.
- **Landlord Record Payment** takes a lump sum with an allocation preview and one consolidated receipt. Paid-up units get a **Record advance** button.
- **Auto-Rent** can start with N months; its monthly limit applies to the regular monthly debit, not the advance.
- **On move-out** the Tenants screen shows "Prepaid through X: refund per lease" and the deposit still held.

For the final SoW: a `rent_periods` table with append-only allocations, reversal entries (a refunded advance must not leave a false rent streak:
count a covered month toward the verified rent record only once its due date passes), refunds of unused months and the deposit on exit, a stored
per-lease price schedule, wallet transaction and daily limits for large advances (ask the payment partner), and the tax treatment of advance rent
(shown separately here; confirm with a tax advisor).

## Leads and discovery interviews

For showing partners who signed up and who can try the software once it is built.

- **Capture lead** (demo bar, any screen): name, company, role, phone/WhatsApp, email, units, what caught their interest, notes and an "agreed to be contacted" tick.
  It warns on a duplicate phone or email, and records the demo brand, persona and screen the lead was captured on.
- **Leads tab** (Owner): the full list (nothing masked), "not yet exported" count, **Export CSV**, **Export JSON**, an optional "new since last export only" filter, per-lead delete (two clicks) and Clear all (type DELETE).
- **Storage.** Leads live in their own `localStorage` key, `guardrail.leads.v1`, apart from the demo state. **New demo** (demo bar, with a confirm step) rebuilds the demo data and
  brand and never touches leads. If the browser blocks storage the form still works, with a banner to export now. Storage is per browser and device: export at the end of each demo day.
- **CSV** has a UTF-8 marker (Excel shows Ugandan names correctly), CRLF rows, escaped commas, quotes and line breaks, and a leading apostrophe on cells that start with `= + - @` (not phone numbers).
  Files are named `leads-YYYY-MM-DD.csv` / `.json`.
- **Discovery** (`src/lib/discovery.js`) has 14 questions drawn from both co-design forms (portfolio, current tracking, last-mile friction, service-charge method, shared-utility billing,
  repair-fund verification, URA export and Rent Passport ratings, why software, WhatsApp/PDF, pricing, local feature wish, sample-sheet pilot, walkthrough).
  Answers save onto the selected lead and every question is a column in the export (`q_portfolio`, `q_ura_export_1to5`, `q_pricing_preference`, …). Choice questions can have an "Other" box and a notes box.
  Answers saved under a question that has since been removed go to a spare `q_other_saved_answers` column, never dropped. To add a question, add one entry to that file.
  The form's "upload an Excel sample" is recorded as a yes/maybe/no pilot signal; the file itself is not stored (this demo only has browser storage), so collect the sheet by email or WhatsApp.

## Tests

```bash
npm test     # vitest + jsdom: money rules (tests/rent.test.js), end-to-end screens (tests/flows.test.jsx), regression (tests/regression.test.jsx)
```

## Diaspora Observer

A read-only owner view: Overview, Ledger, Photos and an Audit log. It reuses the owner screens with every
edit control hidden, and shows a "Read-Only Remote Owner Audit" badge.

## Scope and placeholders

Payments are **logged or simulated**, not processed: no gateway and no escrow. The security deposit is received by the landlord and only labelled and receipted separately here.
QR codes, PDFs, photo uploads and the NIRA check are simulated. The regulatory deposit-custody footer from the white-label SoW is intentionally
not here (deposits are not held in custody yet); build it as a fixed component outside the brand system when escrow is added.

## Where to go next

- Load the brand from the portal subdomain before login (so tenants never see an unbranded flash).
- Replace sample data with an API; keep `lib/calc.js` as the source of truth for money maths.
- Put payment collection behind one adapter (`collectRent`, `onPaymentConfirmed`) so a licensed provider can be swapped later.
