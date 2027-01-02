// A PDF from pages drawn on the phone: each page is its picture, with the words underneath (to search and to copy) and the
// links that open. Written by hand in a few lines: nothing to download, nothing is sent anywhere. Tested in tests/press.test.mjs.
const W = 595.28, H = 841.89; // A4, in points
const WIN = { '€': 128, '‚': 130, '„': 132, '…': 133, '‘': 145, '’': 146, '“': 147, '”': 148, '•': 149, '–': 150, '—': 151, '™': 153 };
const hex = n => n.toString(16).padStart(2, '0').toUpperCase();
const text8 = s => [...String(s).normalize('NFC')].map(c => { const k = c.codePointAt(0); return hex(WIN[c] ?? (k < 256 ? k : 63)); }).join('');
const text16 = s => `FEFF${[...Array(s.length)].map((_, k) => hex(s.charCodeAt(k) >> 8) + hex(s.charCodeAt(k) & 255)).join('')}`;
// Widths of Helvetica over a thousand, to lay the hidden words where the drawn ones are; the rest counts as an «n».
const NARROW = { i: 222, j: 222, l: 222, ' ': 278, '.': 278, ',': 278, ':': 278, ';': 278, '!': 278, t: 278, f: 278, '’': 222, "'": 191, I: 278, r: 333, '(': 333, ')': 333, '-': 333, m: 833, w: 722, M: 833, W: 944, c: 500, s: 500, k: 500, v: 500, x: 500, y: 500, z: 500 };
export const widthOf = s => [...s].reduce((n, c) => n + (NARROW[c] ?? (/[A-Z]/.test(c) ? 690 : 556)), 0) / 1000;
const n2 = v => Number(v.toFixed(2));

/**
 * @param pages [{ jpeg: Uint8Array, width, height, pw?, ph?, words: [{ x, y, w, size, t }], links: [{ x, y, w, h, url }] }], positions on a sheet `width` wide, `y` on the baseline; `pw`, `ph` the pixels of the picture when it is finer
 * @returns Uint8Array
 */
export function makePdf(pages, { title = '' } = {}) {
  const enc = new TextEncoder(); const parts = []; let size = 0; const at = []; const put = b => { const u = typeof b === 'string' ? enc.encode(b) : b; parts.push(u); size += u.length; };
  const obj = (n, body) => { at[n] = size; put(`${n} 0 obj\n`); for (const b of [].concat(body)) put(b); put('\nendobj\n'); };
  put('%PDF-1.5\n'); put(new Uint8Array([37, 226, 227, 207, 211, 10])); const first = 5; const per = 3; const ids = pages.map((_, k) => first + k * per); let next = first + pages.length * per; const extra = [];
  obj(1, '<< /Type /Catalog /Pages 2 0 R /Lang (it-IT) /ViewerPreferences << /DisplayDocTitle true >> >>'); obj(2, `<< /Type /Pages /Count ${pages.length} /Kids [${ids.map(i => `${i} 0 R`).join(' ')}] >>`);
  obj(3, '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>'); obj(4, `<< /Title <${text16(title)}> /Creator (morethere) /Producer (morethere) >>`);
  pages.forEach((p, k) => { const id = ids[k], s = W / p.width; const links = (p.links || []).map(l => { const a = next++; extra.push([a, `<< /Type /Annot /Subtype /Link /Border [0 0 0] /Rect [${n2(l.x * s)} ${n2(H - (l.y + l.h) * s)} ${n2((l.x + l.w) * s)} ${n2(H - l.y * s)}] /A << /S /URI /URI <${[...enc.encode(l.url)].map(hex).join('')}> >> >>`]); return a; });
    const words = (p.words || []).filter(w => w.t.trim()).map(w => { const z = w.size * s, natural = widthOf(w.t) * z; return `/F ${n2(z)} Tf ${n2(Math.max(20, Math.min(300, ((w.w * s) / (natural || 1)) * 100)))} Tz 1 0 0 1 ${n2(w.x * s)} ${n2(H - w.y * s)} Tm <${text8(w.t)}> Tj`; }).join('\n');
    const draw = `q ${W} 0 0 ${H} 0 0 cm /P Do Q\nBT 3 Tr\n${words}\nET`;
    obj(id, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${W} ${H}] /Contents ${id + 1} 0 R /Resources << /XObject << /P ${id + 2} 0 R >> /Font << /F 3 0 R >> >>${links.length ? ` /Annots [${links.map(a => `${a} 0 R`).join(' ')}]` : ''} >>`);
    obj(id + 1, `<< /Length ${enc.encode(draw).length} >>\nstream\n${draw}\nendstream`);
    obj(id + 2, [`<< /Type /XObject /Subtype /Image /Width ${p.pw || p.width} /Height ${p.ph || p.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${p.jpeg.length} >>\nstream\n`, p.jpeg, '\nendstream']); });
  extra.forEach(([n, body]) => obj(n, body)); const xref = size;
  put(`xref\n0 ${next}\n0000000000 65535 f \n${Array.from({ length: next - 1 }, (_, k) => `${String(at[k + 1]).padStart(10, '0')} 00000 n \n`).join('')}trailer\n<< /Size ${next} /Root 1 0 R /Info 4 0 R >>\nstartxref\n${xref}\n%%EOF\n`);
  const out = new Uint8Array(size); let o = 0; for (const u of parts) { out.set(u, o); o += u.length; } return out;
}
