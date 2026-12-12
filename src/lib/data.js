import { loadBrand, DEMO_BRANDS, DEFAULT_BRAND } from './brand.js';

export const NAMES = ['Grace Nakato','Brian Ssemakula','Ruth Auma','Peter Okello','Mary Nabirye','John Byaruhanga','Esther Namutebi','Moses Kigozi','Joan Atim','Ivan Ssentongo','Patience Kemigisha','Allan Mugisha','Doreen Nansubuga','Joseph Wasswa','Irene Tumusiime','Henry Lubega','Sharon Akello','Robert Kabuye','Lydia Nalwoga','Simon Opio','Harriet Nambi','Isaac Mwesigwa','Juliet Achieng','Fred Kyagulanyi'];

export const TABS = {
  O: [['onb','Sign up'],['props','Properties'],['dash','Dashboard'],['ten','Tenants'],['bill','Billing & Ledger'],['util','Service charge'],['mnt','Maintenance'],['exp','Reports'],['disc','Discovery'],['leads','Leads'],['set','Settings']],
  D: [['dash','Overview'],['bill','Ledger'],['gal','Photos'],['audit','Audit log']],
  S: [['sp', 'Sponsor payment']],
  C: [['meters','Meter readings'],['wo','Work orders'],['hand','Visitors & handover']],
  T: [['onb','Sign up'],['pay','My rent order'],['stmt','Statement & receipts'],['report','Report an issue'],['notice','Notices & contacts']],
};

export const SCC = ['Common area cleaning & waste management','Common area lighting','Security across shifts','Lift & generator servicing','Standby generator fuel','Shared water & landscaping','Capital replacement / sinking fund reserve'];

export const nm = (n, p, f) => {
  const r = [];
  if (p === 'ab') { const h = Math.ceil(n / 2); for (let i = 1; i <= n; i++) r.push(i <= h ? 'A' + i : 'B' + (i - h)); }
  else if (p === 'fl') { const k = Math.ceil(n / f); for (let i = 0; i < n; i++) r.push(String((Math.floor(i / k) + 1) * 100 + (i % k) + 1)); }
  else for (let i = 1; i <= n; i++) r.push('Unit ' + String(i).padStart(2, '0'));
  return r;
};
export const wid = u => 'WTR-' + String(u.id).replace(/^Unit\s*/i, '');
export const sqm = u => u.sqm || ({ '1BR': 50, '2BR': 75, '3BR': 110 }[u.ty] || 60);
// maps an expense category to a service-charge budget line (-1 = not service charge)
export const scm = c => /clean|garbage|waste/i.test(c) ? 0 : /light/i.test(c) ? 1 : /secur/i.test(c) ? 2 : /lift|servic/i.test(c) ? 3 : /fuel/i.test(c) ? 4 : /water|landscap/i.test(c) ? 5 : -1;

// Default service-charge budget for a new property: the standard 7 lines + sinking fund, scaled to its size
export const SC_DEFAULT = [4200000, 2400000, 14400000, 3600000, 3000000, 1800000, 3000000];
export const newBudget = (n, type) => ({ meth: type === 'Commercial Arcade' ? 'floor' : 'equal', b: SC_DEFAULT.map(x => Math.round(x * n / 24 / 1000) * 1000), base: [0, 0, 0, 0, 0, 0, 0], issued: false });

export const initialState = () => ({
  role: 'O', tab: 'onb', gen: false, gf: 'all', bf: 'all', bq: '', acc: 0, tariff: 3500,
  brand: loadBrand(),
  props: [], pf: 'all', me: 'B3', invites: [], period: 'Nov 2026', txs: [], mandates: [], delegations: [],
  units: [], rec: [], tix: [], exp: [], fuel: [], hand: [], notes: [],
  bld: { name: 'Acacia Heights Apartments', type: 'Residential Apartments', loc: 'Bukoto, Nakawa Division, Kampala', n: 24, pre: 'ab', flo: 4, r1: 900000, r2: 1300000, r3: 1800000, svc: 30000, garb: 20000 },
  ob: { step: 1, who: 'O', email: '', phone: '', agree: false, nat: '', nin: '', alt: false, idtype: 'Passport', idfile: '', verified: false, vname: '', err: '', co: '' },
  sc: {},
  set: {
    tab: 'profile', ent: 'company', fn: 'David', ln: 'Musoke', em: 'manager@kampalaheights.ug', ph: '+256 701 000 222',
    staff: [
      { n: 'David Musoke', r: 'Owner / MD', b: 'Full Access', c: 'b-g', p: 'Can see and change everything.' },
      { n: 'Peter Kato', r: 'Site Caretaker, Bukoto', b: 'Restricted', c: 'b-a', p: 'Can log water meters and maintenance photos only. Cannot edit or delete rent receipts.' },
      { n: 'Dr. Denis Mukasa', r: 'Diaspora Observer, London', b: 'Read-Only', c: 'b-n', p: 'Read-only audit log and photo view.' },
    ],
    tg: { inv: true, od: true, ls: true, wm: true }, invd: '3', odd: '3', odm: 'Auto (WhatsApp → SMS)',
    bank: 'Stanbic Bank Uganda', an: 'Kampala Heights Properties Ltd', ac: '9030012345678', br: 'Kampala Road Branch', momo: '458912 (Kampala Heights)',
    co: 'Kampala Heights Properties Ltd', ursb: '80020001234567', tin: '1001234567', vat: false, vatn: '',
    sid: 'KLA-HEIGHTS', gcal: false,
    addr: { bp: 'Africourts / Plot 14, Acacia View', st: 'Bukoto-Kisaasi Road', sub: 'Bukoto', div: 'Nakawa Division', city: 'Kampala', cty: 'Uganda' },
  },
});

// Adds a property to the portfolio and creates all its units as VACANT.
// Unit IDs must be unique across the portfolio, so every property after the first gets a short prefix (e.g. MP-A1).
export function generate(d) {
  const b = d.bld, n = Math.max(1, Math.min(60, b.n || 1)), ns = nm(n, b.pre, b.flo), rt = { '1BR': b.r1, '2BR': b.r2, '3BR': b.r3 }, ty = ['1BR','2BR','2BR','3BR'];
  const pid = 'p' + (d.props.length + 1), name = b.name.trim() || 'Property ' + (d.props.length + 1);
  const code = d.props.length ? (name.split(/\s+/).filter(w => /^[A-Za-z0-9]/.test(w)).slice(0, 2).map(w => w[0]).join('').toUpperCase() || 'P' + (d.props.length + 1)) : '';
  const taken = new Set(d.units.map(u => u.id)), base = d.units.length;
  d.props.push({ id: pid, name, type: b.type, loc: b.loc.trim() });
  d.sc[pid] = newBudget(n, b.type);
  ns.forEach((id0, i) => {
    let id = code ? code + '-' + id0.replace(/^Unit\s*/i, '') : id0;
    if (taken.has(id)) id = pid + '-' + id0.replace(/^Unit\s*/i, '');
    taken.add(id);
    const k = ty[i % 4], j = base + i;
    d.units.push({ id, pid, ty: k, rent: rt[k], svc: b.svc, garb: b.garb, status: 'vacant', vac: 0, lease: 0, prev: 100 + j * 13, cur: 100 + j * 13 + 5 + (j * 3 + 3) % 8, yaka: '0412' + (7000 + j * 37) });
  });
  Object.assign(d, { gen: true, tab: 'dash', pf: d.props.length > 1 ? pid : 'all' });
  d.bld.name = ''; d.bld.loc = ''; // ready for the next property
}

// Loads the sample Kampala building (matches the SoW numbers)
export function sample(d) {
  const ids = nm(24, 'ab', 4), o1 = ['A1','A2','A3','A4','A12'];
  Object.assign(d.bld, { n: 24, pre: 'ab', name: '', loc: '' });
  d.props = [{ id: 'p1', name: 'Acacia Heights Apartments', type: 'Residential Apartments', loc: 'Bukoto, Nakawa Division, Kampala' }]; d.pf = 'all'; d.me = 'B3'; d.invites = []; d.period = 'Nov 2026'; d.txs = []; d.mandates = []; d.delegations = [];
  d.sc = { p1: { meth: 'equal', b: [...SC_DEFAULT], base: [3150000, 2200000, 12000000, 2600000, 2600000, 1200000, 3000000], issued: false } };
  d.units = ids.map((id, i) => {
    const ty = o1.includes(id) ? '1BR' : id === 'B1' ? '3BR' : '2BR', rent = { '1BR': 900000, '2BR': 1300000, '3BR': 1800000 }[ty], vac = id === 'A12' || id === 'B12';
    const u = { id, pid: 'p1', ty, rent, svc: 30000, garb: 20000, prev: 100 + i * 13, cur: 100 + i * 13 + 5 + (i * 3 + 3) % 8, yaka: '0412' + (7000 + i * 37), lease: 120 + (i * 17) % 240, status: vac ? 'vacant' : 'paid', vac: vac ? 14 : 0 };
    if (!vac) { u.t = NAMES[i % NAMES.length]; u.ph = '+256 7' + (70 + i % 9) + ' ' + (100 + i * 37 % 900) + ' ' + (200 + i * 53 % 800); u.paid = rent + 50000; u.pd = (1 + i % 12) + ' Nov'; }
    return u;
  });
  const x = (id, o) => Object.assign(d.units.find(u => u.id === id), o);
  x('B3', { t: 'Sarah Namukasa', status: 'due', due: 2, paid: 0, fx: 1350000 });
  x('A9', { status: 'overdue', days: 12, paid: 0, fx: 1350000 });
  x('A3', { lease: 25 }); x('B6', { lease: 52 });
  d.rec = d.units.filter(u => u.status === 'paid').map((u, i) => ({ no: 'RV-' + (70001 + i), unit: u.id, t: u.t, amt: u.paid, ref: i % 2 ? 'MTN MoMo ' + (8800000 + i * 911) : 'Stanbic Ref #' + (8800 + i), period: 'Nov 2026' }));
  ['Aug','Sep','Oct'].forEach((m, i) => d.rec.push({ no: 'RV-6' + (9001 + i), unit: 'B3', t: 'Sarah Namukasa', amt: 1350000, ref: 'MTN MoMo ' + (7700100 + i * 77), period: m + ' 2026' }));
  d.tix = [
    { id: 1, unit: 'A4', title: 'Leaking kitchen tap', pri: 'Urgent', st: 'Submitted' },
    { id: 2, unit: 'B5', title: 'Dead socket in bedroom', pri: 'Medium', st: 'Submitted' },
    { id: 3, unit: 'A10', title: 'Corridor light flickering', pri: 'Low', st: 'Technician Assigned', vendor: 'Joel Electricals', cost: 60000 },
  ];
  d.exp = [['Security','Askari guards (2)',1600000],['Cleaning','Compound & stairwell cleaning',600000],['Garbage','KCCA garbage collection',250000],['Generator Fuel','Diesel, 4 refills',900000],['Repairs','Pump servicing & minor repairs',800000]].map(a => ({ pid: 'p1', d: 'Nov 2026', c: a[0], n: a[1], amt: a[2], r: true, by: 'Caretaker (Moses)' }));
  d.fuel = [{ d: '03 Nov', l: 60, c: 300000 }, { d: '17 Nov', l: 60, c: 300000 }];
  d.notes = [{ d: 'Sat 28 Nov', t: 'Scheduled water tank cleaning. Please store water on Friday evening.' }, { d: 'Tue 1 Dec', t: 'December rent invoices will be sent by WhatsApp.' }];
  d.hand = [{ d: 'Today 09:10', k: 'Visitor', n: 'Plumber quote visit, Unit A4' }];
  d.gen = true; d.role = 'O'; d.tab = 'dash';
}

// Demo-bar brand switcher: swaps the brand and the legal details that print on documents
export function applyDemoBrand(d, key) {
  const p = DEMO_BRANDS.find(x => x.key === key);
  if (!p) { d.brand = { ...DEFAULT_BRAND }; return; }
  d.brand = { name: p.name, color: p.color, logo: null };
  Object.assign(d.set, { co: p.name, tin: p.tin, ursb: p.ursb });
  Object.assign(d.set.addr, p.addr);
}
