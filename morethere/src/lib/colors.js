// The colours of a picture, and what they are called. Worked out on the phone from the picture already on the screen.
// Tested in tests/insight.test.mjs.
const NAMES = [
  ['Nero', '#141414'], ['Inchiostro', '#1f232b'], ['Antracite', '#36393d'], ['Ardesia', '#57616e'], ['Grigio ferro', '#66696d'], ['Grigio', '#8a8c8f'], ['Grigio perla', '#bcbec0'], ['Bianco', '#f6f6f4'], ['Ghiaccio', '#dfe3e2'], ['Avorio', '#f2ead8'], ['Crema', '#eddcb8'], ['Sabbia', '#d4bc94'], ['Beige', '#c9b59c'], ['Tortora', '#9c8b7a'],
  ['Caffè', '#4a3526'], ['Cioccolato', '#6b442a'], ['Noce', '#8a6240'], ['Cuoio', '#a8703f'], ['Caramello', '#c68642'], ['Terracotta', '#bf6244'], ['Mattone', '#96432f'], ['Ruggine', '#a8482a'], ['Arancio', '#e8802c'], ['Albicocca', '#f3b183'], ['Pesca', '#f5c6a5'],
  ['Ocra', '#c8932e'], ['Senape', '#c9a227'], ['Giallo', '#f3cf3a'], ['Limone', '#f4e96b'], ['Oliva', '#7a7a35'], ['Salvia', '#a3ac8c'], ['Tiglio', '#c3cba9'], ['Verde muschio', '#5c6b3c'], ['Verde bosco', '#2c4a34'], ['Verde bottiglia', '#2f5f46'], ['Verde felce', '#4f7f5d'], ['Verde', '#3f9152'], ['Verde prato', '#7fae4f'], ['Menta', '#a7d8be'], ['Verde acqua', '#6fbfb0'], ['Petrolio', '#1f5560'], ['Turchese', '#33b5c0'],
  ['Azzurro', '#8cbfe2'], ['Celeste', '#c0dcec'], ['Carta da zucchero', '#7f9cb8'], ['Blu avio', '#5d7292'], ['Blu', '#2f5fb3'], ['Blu oltremare', '#27408b'], ['Blu notte', '#1c2a4a'], ['Blu polvere', '#a9b6c9'], ['Indaco', '#473f8c'], ['Viola', '#7d4a9c'], ['Lilla', '#c7b0dc'], ['Prugna', '#5b2a47'], ['Malva', '#a88296'],
  ['Rosa antico', '#cf9b9b'], ['Cipria', '#ecd0c8'], ['Rosa', '#f0a6bd'], ['Fucsia', '#d2327f'], ['Corallo', '#ee7460'], ['Rosso', '#cf2b2b'], ['Bordeaux', '#6f1d2c'],
];
const lin = c => { const v = c / 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
/** OKLab: distances in it look like distances to the eye. */
export function lab([r, g, b]) { const R = lin(r), G = lin(g), B = lin(b); const l = Math.cbrt(0.4122214708 * R + 0.5363325363 * G + 0.0514459929 * B), m = Math.cbrt(0.2119034982 * R + 0.6806995451 * G + 0.1073969566 * B), s = Math.cbrt(0.0883024619 * R + 0.2817188376 * G + 0.6299787005 * B);
  return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.8086757660 * s]; }
const far = (a, b) => Math.hypot((a[0] - b[0]) * 0.8, a[1] - b[1], a[2] - b[2]); // lightness counts a little less than hue
const rgbOf = h => [1, 3, 5].map(k => parseInt(h.slice(k, k + 2), 16));
export const hexOf = rgb => `#${rgb.map(v => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, '0')).join('')}`.toUpperCase();
const BOOK = NAMES.map(([name, h]) => ({ name, at: lab(rgbOf(h)) }));
// For a name the tint counts more than how light it is: a pale green is never «beige».
const unlike = (a, b) => Math.hypot((a[0] - b[0]) * 0.6, (a[1] - b[1]) * 1.6, (a[2] - b[2]) * 1.6);
export const nameOf = rgb => { const p = lab(rgb); return BOOK.reduce((a, b) => (unlike(b.at, p) < unlike(a.at, p) ? b : a)).name; };

/**
 * The colours that make a picture, the widest first: [{ rgb, hex, name, part }], up to `n`, each clearly different.
 * @param px [[r, g, b], …] taken evenly from the picture. The same picture always gives the same answer.
 */
export function paletteOf(px, n = 5) {
  if (!px.length) return [];
  const pts = px.map(rgb => ({ rgb, at: lab(rgb) })); const k = Math.min(9, pts.length);
  // Starts as far apart as the picture allows, so a small bright detail is not lost in a large background.
  const mid = [0, 1, 2].map(j => pts.reduce((a, p) => a + p.at[j], 0) / pts.length); const seeds = [pts.reduce((a, p) => (far(p.at, mid) < far(a.at, mid) ? p : a)).at];
  while (seeds.length < k) { let best = null, d = -1; for (const p of pts) { const q = Math.min(...seeds.map(s => far(s, p.at))); if (q > d) { d = q; best = p; } } if (d < 0.03) break; seeds.push(best.at); }
  let groups = seeds.map(at => ({ at, list: [] }));
  for (let r = 0; r < 12; r++) { groups.forEach(g => { g.list = []; }); for (const p of pts) groups.reduce((a, g) => (far(g.at, p.at) < far(a.at, p.at) ? g : a)).list.push(p); groups = groups.filter(g => g.list.length); groups.forEach(g => { g.at = [0, 1, 2].map(j => g.list.reduce((a, p) => a + p.at[j], 0) / g.list.length); }); }
  groups.sort((a, b) => b.list.length - a.list.length); const out = [];
  for (const g of groups) { const part = g.list.length / pts.length; const vivid = Math.hypot(g.at[1], g.at[2]); if (part < (vivid > 0.09 ? 0.015 : 0.04)) continue;
    const rgb = g.list.reduce((a, p) => (far(p.at, g.at) < far(a.at, g.at) ? p : a)).rgb; const name = nameOf(rgb); // a colour that is really in the picture
    const twin = out.find(o => o.name === name || far(lab(o.rgb), g.at) < 0.075); if (twin) { twin.part += part; continue; } out.push({ rgb, hex: hexOf(rgb), name, part }); }
  return out.sort((a, b) => b.part - a.part).slice(0, n);
}
/** Which of the palette a dot belongs to. */
export const nearestOf = (rgb, palette) => { const p = lab(rgb); let best = 0; palette.forEach((c, k) => { if (far(lab(c.rgb), p) < far(lab(palette[best].rgb), p)) best = k; }); return best; };
/** «Terracotta, sabbia e salvia». */
export const colourLine = palette => { const l = palette.slice(0, 3).map((c, k) => (k ? c.name.toLowerCase() : c.name)); return l.length > 1 ? `${l.slice(0, -1).join(', ')} e ${l.at(-1)}` : l[0] || ''; };
