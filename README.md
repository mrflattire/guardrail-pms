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
  lib/        data.js (state + sample data) · calc.js (all money maths) · brand.js · logo.js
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
- The URA tax sidebar stays portfolio-wide on purpose (tax is on the owner's total rent). Statements follow the selection.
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

## Diaspora Observer

A read-only owner view: Overview, Ledger, Photos and an Audit log. It reuses the owner screens with every
edit control hidden, and shows a "Read-Only Remote Owner Audit" badge.

## Scope and placeholders

Payments are **logged**, not processed: no gateway, escrow or deposit holding. QR codes, PDFs, photo uploads and
the NIRA check are simulated. The regulatory deposit-custody footer from the white-label SoW is intentionally
not here (this app has no deposits); build it as a fixed component outside the brand system when that product exists.

## Where to go next

- Load the brand from the portal subdomain before login (so tenants never see an unbranded flash).
- Replace sample data with an API; keep `lib/calc.js` as the source of truth for money maths.
- Put payment collection behind one adapter (`collectRent`, `onPaymentConfirmed`) so a licensed provider can be swapped later.
