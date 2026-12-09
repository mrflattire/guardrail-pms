// Accepts PNG / JPG / WebP only, checks the real file bytes (not just the extension),
// then re-draws it on a canvas at most 256px wide/tall. Re-drawing strips metadata and any embedded payload.
const OK = ['image/png', 'image/jpeg', 'image/webp'];
export const LOGO_MAX_BYTES = 5 * 1024 * 1024;

export async function processLogo(file) {
  if (!OK.includes(file.type)) throw new Error('Use a PNG, JPG or WebP image.');
  if (file.size > LOGO_MAX_BYTES) throw new Error('That image is over 5MB.');
  const h = new Uint8Array(await file.slice(0, 12).arrayBuffer());
  const ascii = (a, b) => String.fromCharCode(...h.slice(a, b));
  const png = h[0] === 0x89 && ascii(1, 4) === 'PNG', jpg = h[0] === 0xff && h[1] === 0xd8, webp = ascii(0, 4) === 'RIFF' && ascii(8, 12) === 'WEBP';
  if (!(png || jpg || webp)) throw new Error('That file is not a valid image.');
  let bmp;
  try { bmp = await createImageBitmap(file); } catch { throw new Error('That image could not be read.'); }
  const k = Math.min(1, 256 / Math.max(bmp.width, bmp.height));
  const w = Math.max(1, Math.round(bmp.width * k)), hgt = Math.max(1, Math.round(bmp.height * k));
  const c = document.createElement('canvas'); c.width = w; c.height = hgt;
  c.getContext('2d').drawImage(bmp, 0, 0, w, hgt);
  const out = c.toDataURL('image/webp', 0.9);
  return out.startsWith('data:image/webp') ? out : c.toDataURL('image/png');
}
