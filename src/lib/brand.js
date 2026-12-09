import { PLATFORM } from '../config.js';

export const SWATCHES = [['Forest Emerald', '#0f6b4a'], ['Royal Navy', '#14307a'], ['Burgundy Slate', '#6d2338'], ['Warm Gold', '#c8962e'], ['Charcoal', '#2b3139']];
export const DEFAULT_BRAND = { name: PLATFORM.name, color: '#0b3fd1', logo: null };

// One-click presets for live pitches (fictional agencies, fictional registration numbers)
export const DEMO_BRANDS = [
  { key: 'kh', name: 'Kampala Heights Properties Ltd', hint: 'Emerald · Residential Apartments', color: '#0f6b4a', tin: '1001234567', ursb: '80020001234567', addr: { bp: 'Plot 14, Acacia View', st: 'Bukoto-Kisaasi Road', sub: 'Bukoto', city: 'Kampala' } },
  { key: 'cv', name: 'Container Village & Plaza Management', hint: 'Royal Navy · Commercial Arcade', color: '#14307a', tin: '1009876543', ursb: '80020009876543', addr: { bp: 'Plot 8, Container Village', st: 'Kikuubo Lane', sub: 'Kampala Central', city: 'Kampala' } },
  { key: 'mp', name: 'Meridian Property Group', hint: 'Burgundy · Enterprise Portfolio', color: '#6d2338', tin: '1004455667', ursb: '80020004455667', addr: { bp: 'Level 6, Plot 22', st: 'Kampala Road', sub: 'Central Division', city: 'Kampala' } },
];

// ---------- colour maths ----------
const hex2rgb = h => { h = h.replace('#', ''); if (h.length === 3) h = [...h].map(c => c + c).join(''); return [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16)); };
const rgb2hex = (r, g, b) => '#' + [r, g, b].map(x => Math.round(Math.max(0, Math.min(255, x))).toString(16).padStart(2, '0')).join('');
export const validHex = h => /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.test(String(h).trim());
export const normHex = h => { h = String(h).trim().replace('#', ''); if (h.length === 3) h = [...h].map(c => c + c).join(''); return '#' + h.toLowerCase(); };
const lum = rgb => { const f = c => { c /= 255; return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); }; return 0.2126 * f(rgb[0]) + 0.7152 * f(rgb[1]) + 0.0722 * f(rgb[2]); };
export const contrast = (a, b) => { const [x, y] = [lum(hex2rgb(a)), lum(hex2rgb(b))].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
const mix = (a, b, t) => { const A = hex2rgb(a), B = hex2rgb(b); return rgb2hex(...A.map((v, i) => v + (B[i] - v) * t)); };
const toHsl = hex => { const [r, g, b] = hex2rgb(hex).map(v => v / 255), mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2; let h = 0, s = 0; if (mx !== mn) { const d = mx - mn; s = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn); h = mx === r ? (g - b) / d + (g < b ? 6 : 0) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; h *= 60; } return [h, s, l]; };
const fromHsl = (h, s, l) => { const a = s * Math.min(l, 1 - l), f = n => { const k = (n + h / 30) % 12; return l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)); }; return rgb2hex(f(0) * 255, f(8) * 255, f(4) * 255); };

const DARK = '#1a1405';
// Everything the UI needs, derived from one colour. Status colours (green/amber/red) are never touched.
export function themeVars(color) {
  const onBrand = contrast(color, '#ffffff') >= contrast(color, DARK) ? '#ffffff' : DARK;
  const [h, s, l] = toHsl(color);
  let L = l, accent = color;
  while (contrast(accent, '#ffffff') < 4.5 && L > 0.05) { L -= 0.02; accent = fromHsl(h, s, L); } // readable as text on white
  return {
    '--brand': color,
    '--brand-2': mix(color, onBrand === '#ffffff' ? '#000000' : '#ffffff', 0.16),
    '--on-brand': onBrand,
    '--accent-text': accent,
    '--bg': fromHsl(h, Math.min(s, 0.45), 0.965),
    '--line': fromHsl(h, Math.min(s, 0.3), 0.89),
    '--brand-tint': fromHsl(h, Math.min(s, 0.5), 0.93),
  };
}
export const applyTheme = color => { const v = themeVars(color), st = document.documentElement.style; Object.keys(v).forEach(k => st.setProperty(k, v[k])); };

// ---------- identity helpers ----------
const SKIP = /^(ltd|limited|llc|inc|plc|co|and|&|the|of)$/i;
export const monogram = name => {
  const w = String(name).replace(/[^\p{L}\p{N}\s&]/gu, ' ').split(/\s+/).filter(x => x && !SKIP.test(x));
  if (!w.length) return '··';
  return (w.length > 1 ? w[0][0] + w[1][0] : w[0].slice(0, 2)).toUpperCase();
};

const RESERVED = ['www', 'app', 'admin', 'api', 'mail', 'support', 'status', 'guardrail'];
const TAKEN = ['demo', 'test'];
const TRAIL = ['ltd', 'limited', 'llc', 'inc', 'plc', 'co', 'company', 'properties', 'property', 'group', 'management', 'services'];
export const slugify = name => {
  let w = String(name).toLowerCase().replace(/&/g, ' ').split(/[^a-z0-9]+/).filter(x => x && x !== 'and' && x !== 'the' && x !== 'of');
  while (w.length > 1 && TRAIL.includes(w[w.length - 1])) w.pop();
  let s = w.join('').slice(0, 30) || 'workspace';
  if (RESERVED.includes(s) || TAKEN.includes(s)) s += '-2';
  return s;
};
export const portalHost = b => (b.name === PLATFORM.name ? PLATFORM.domain : slugify(b.name) + '.' + PLATFORM.domain);
export const receiptLink = (b, no) => portalHost(b) + '/r/' + String(no).replace(/^RV-/, '');

// ---------- persistence ----------
const KEY = 'guardrail.brand.v1';
export const loadBrand = () => { try { const x = JSON.parse(localStorage.getItem(KEY)); if (x && x.name && validHex(x.color)) return { name: String(x.name).slice(0, 80), color: normHex(x.color), logo: typeof x.logo === 'string' && x.logo.startsWith('data:image/') ? x.logo : null }; } catch { /* no storage */ } return { ...DEFAULT_BRAND }; };
export const saveBrand = b => { try { localStorage.setItem(KEY, JSON.stringify(b)); } catch { /* storage full or blocked */ } };

export const inviteLink = (b, token) => 'https://' + portalHost(b) + '/join/' + token;
export const sponsorLink = (b, token) => 'https://' + portalHost(b) + '/pay/' + token;
