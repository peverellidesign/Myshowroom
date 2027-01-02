// A discovery outside morethere: a picture with the logo, an A4 sheet to print or to send as a PDF, a reference to quote, and the
// press review of a whole collection. Everything is drawn on the phone. What is always there: who published it and the link,
// readable and as a code to scan. What is never there on its own: your notes, and a photo that is not yours.
import { clusters, seats } from './insight.js';
import { ownWords } from './why.js';

const INK = '#1d1d1f', GREY = '#6e6e73', SOFT = '#8e8e93', BLUE = '#223153', PALE = '#b9c3d6', LINE = '#e3e6ec';
const FACE = 'Inter, -apple-system, "Helvetica Neue", Arial, sans-serif';
const SIZE = { card: [1080, 1350], page: [1240, 1754] }; const FINE = 1.6; // A4 at 240 dots an inch, for the printer
const day = (t, o = { day: 'numeric', month: 'long', year: 'numeric' }) => new Date(t).toLocaleDateString('it-IT', o).replace(/^1 /, '1º ');
const clean = s => String(s || '').replace(/\s+/g, ' ').trim();

/** What goes out of a discovery: { title, source, url, at, points, words, topics, photo }. */
export function pieceOf(item, { facts = null, source = '', photo = '' } = {}) {
  const lines = String(item.note || '').split('\n').map(l => l.trim()).filter(Boolean); const points = lines.filter(l => l.startsWith('• ')).map(l => clean(l.slice(2)));
  const words = ownWords(item.note).split('\n').map(l => l.trim()).filter(l => l && !l.startsWith('• ')).join(' ').trim(); const url = /^https?:\/\//i.test(item.url || '') ? item.url : '';
  return { title: clean(item.title), source: url ? source : '', url, at: facts?.published || 0, points, words: clean([words, item.done_note].filter(Boolean).join('. ')), topics: facts?.topics?.length >= 3 ? facts.topics.slice(0, 5) : null, photo: url ? '' : photo, when: item.memory_date || '' };
}
/** «Titolo», Il Post, 31 dicembre 2026. https://… (consultato il 2 gennaio 2027): for a presentation, a report, a thesis. */
export const quoteOf = (p, now = Date.now()) => { const t = p.title.replace(/[«»]/g, '"'); const first = [`«${t}»`, p.source, p.at ? day(p.at) : ''].filter(Boolean).join(', '); return p.url ? `${first}. ${p.url} (consultato ${/^(8|11) /.test(day(now)) ? 'l’' : 'il '}${day(now)})` : first; };
/** «ci-eravamo-dimenticati.pdf»: a name for the file that says what is in it. */
export const fileName = (t, ext) => `${(clean(t).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60).replace(/-[^-]*$/, m => (m.length < 4 ? '' : m))) || 'morethere'}.${ext}`;
export const lineOf = p => [p.source, p.at ? day(p.at) : p.when ? day(Date.parse(`${p.when}T12:00:00`)) : ''].filter(Boolean).join(', ');

// ---- drawing ------------------------------------------------------------------------------------------------------

let qr = null; const ready = async () => { const [m] = await Promise.all([import('qrcode-generator'), ...['600 60px Inter', '400 30px Inter'].map(f => document.fonts?.load(f).catch(() => {}))]); qr = m.default || m; };
/** A pen on a canvas that remembers the words it wrote and the links, for the PDF. */
function pen(w, h, fine = 1) {
  const canvas = document.createElement('canvas'); canvas.width = Math.round(w * fine); canvas.height = Math.round(h * fine); const c = canvas.getContext('2d'); c.scale(fine, fine); c.fillStyle = '#fff'; c.fillRect(0, 0, w, h); c.textBaseline = 'alphabetic'; const words = [], links = [];
  const font = (size, bold) => { c.font = `${bold ? 600 : 400} ${size}px ${FACE}`; c.letterSpacing = bold && size > 30 ? `${(-size * 0.022).toFixed(1)}px` : '0px'; };
  /** The text in lines no wider than `w`; the last of `max` ends with «…». */
  const wrap = (t, size, bold, width, max = 99) => { font(size, bold); const out = []; let l = ''; for (const word of clean(t).split(' ').flatMap(x => (c.measureText(x).width > width ? x.match(new RegExp(`.{1,${Math.max(4, Math.floor(width / (size * 0.62)))}}`, 'gu')) : [x]))) { const next = l ? `${l} ${word}` : word; if (l && c.measureText(next).width > width) { out.push(l); l = word; } else l = next; } if (l) out.push(l);
    if (out.length > max) { out.length = max; let t2 = out[max - 1]; while (t2 && c.measureText(`${t2}…`).width > width) t2 = t2.slice(0, -1); out[max - 1] = `${t2.replace(/[\s,;:.]+$/, '')}…`; } return out; };
  const say = (t, x, y, size, { bold = false, color = INK, align = 'left' } = {}) => { font(size, bold); c.fillStyle = color; c.textAlign = 'left'; const width = c.measureText(t).width; const a = align === 'right' ? x - width : align === 'center' ? x - width / 2 : x; c.fillText(t, a, y); words.push({ x: a, y, w: width, size, t }); return width; };
  const para = (t, x, y, size, width, { lead = 1.35, max, ...o } = {}) => { const l = wrap(t, size, o.bold, width, max); l.forEach((s, k) => say(s, x, y + k * size * lead, size, o)); return y + l.length * size * lead; };
  const rule = (x, y, width, color = LINE) => { c.fillStyle = color; c.fillRect(x, y, width, 2); };
  const dots = (x, y, width, rows, step, r = 1.6) => { c.fillStyle = '#c9d0dd'; for (let j = 0; j < rows; j++) for (let a = x; a <= x + width + 1; a += step) { c.beginPath(); c.arc(a, y + j * step, r, 0, 7); c.fill(); } };
  const code = (url, x, y, size) => { let q; for (const level of ['M', 'L']) { try { q = qr(0, level); q.addData(url); q.make(); break; } catch { q = null; } } if (!q) return 0; const n = q.getModuleCount(); const m = size / n; c.fillStyle = '#17243d'; for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) if (q.isDark(i, j)) c.fillRect(Math.round(x + j * m), Math.round(y + i * m), Math.ceil(m), Math.ceil(m)); links.push({ x, y, w: size, h: size, url }); return size; };
  /** The page's own names as clusters of dots, as in «Di cosa parla davvero». */
  const names = (list, x, y, size) => { const k = size / 280; for (const [i, n] of clusters(list).entries()) { const cx = x + (n.x + 140) * k, cy = y + (n.y - 7 + 140) * k; c.fillStyle = i ? PALE : BLUE; for (const [a, b] of seats(n.n, n.gap * Math.sqrt(n.n), n.gap).at) { c.beginPath(); c.arc(cx + a * k, cy + b * k, n.gap * 0.4 * k, 0, 7); c.fill(); } say(n.label, cx, cy + (n.r + 11) * k, Math.max(15, 11.5 * k), { bold: !i, color: i ? SOFT : BLUE, align: 'center' }); } };
  return { canvas, width: w, height: h, c, words, links, wrap, say, para, rule, dots, code, names, link: (x, y, w2, h2, url) => links.push({ x, y, w: w2, h: h2, url }) };
}
// As an image, not as a download: the page's security rules allow it also for a file still on the phone.
const picture = async (c, src, x, y, w, h, r) => { const b = Object.assign(new Image(), { crossOrigin: 'anonymous', src }); await b.decode(); const s = Math.max(w / b.width, h / b.height); c.save(); c.beginPath(); c.roundRect(x, y, w, h, r); c.clip(); c.drawImage(b, x + (w - b.width * s) / 2, y + (h - b.height * s) / 2, b.width * s, b.height * s); c.restore(); };
/** A point of the page has a dot; your own words have a line beside them. */
const mark = (c, x, y, tall, r = 6) => { c.fillStyle = BLUE; if (tall) return c.fillRect(x + 4, y, 4, tall); c.beginPath(); c.arc(x + 7, y + 20, r, 0, 7); return c.fill(); };
const short = url => { try { const u = new URL(url); return `${u.hostname.replace(/^www\./, '')}${u.pathname === '/' ? '' : u.pathname}`.replace(/\/$/, ''); } catch { return url; } };

/** The picture with the logo, to send or to post. */
export async function drawCard(p, { words = false } = {}) {
  await ready(); const [W, H] = SIZE.card; const M = 84, IN = W - 2 * M; const k = pen(W, H); const foot = H - M; let y = M + 34;
  k.say('morethere', M, y, 40, { bold: true }); const line = lineOf(p); const text = [...(words && p.words ? [{ t: p.words, mine: true }] : []), ...p.points.map(t => ({ t }))];
  const head = k.wrap(p.title, 62, true, IN, 6); const size = head.length <= 2 ? 78 : head.length <= 4 ? 64 : 54; y += 66;
  if (p.photo) { const h = 620 - Math.max(0, head.length - 2) * 60; await picture(k.c, p.photo, M, y, IN, h, 28).then(() => { y += h + 30; }).catch(() => {}); }
  else if (p.topics && !text.length) { k.names(p.topics, W / 2 - 270, y - 10, 540); y += 570; }
  y = k.para(p.title, M, y + size * 0.92, size, IN, { bold: true, lead: 1.14, max: size === 54 ? 6 : 5 }); if (line) { y += 4; k.say(line, M, y, 30, { color: GREY }); y += 34; }
  const room = p.url ? 200 : 20; for (const { t, mine } of text.slice(0, 3)) { const l = k.wrap(t, 34, false, IN - 42, 4); if (y + 30 + l.length * 46 > foot - room) break; y += 26; mark(k.c, M, y + 2, mine && l.length * 46 - 6, 7); y = k.para(t, M + 42, y + 34, 34, IN - 42, { max: 4, lead: 1.36 }) - 12; }
  if (p.topics && text.length && foot - room - y > 400) { const s = Math.min(foot - room - y - 10, 520); k.names(p.topics, W / 2 - s / 2, y + 10, s); }
  if (p.url) { k.rule(M, foot - 168, IN); k.code(p.url, W - M - 136, foot - 136, 136); k.say('L’originale', M, foot - 78, 30, { bold: true }); k.para(short(p.url), M, foot - 34, 26, IN - 190, { color: GREY, max: 1 }); }
  return seal(k, 0.92);
}

const top = (k, M, W, right) => { k.say('morethere', M, 104, 30, { bold: true }); if (right) k.say(right, W - M, 104, 21, { color: GREY, align: 'right' }); };
/** One A4 sheet: what it says, where it comes from, room to write. */
export async function drawPage(p, { words = false, now = Date.now() } = {}) {
  await ready(); const [W, H] = SIZE.page; const M = 110, IN = W - 2 * M; const k = pen(W, H, FINE); top(k, M, W, day(now)); const size = k.wrap(p.title, 58, true, IN).length > 3 ? 46 : 58;
  let y = k.para(p.title, M, 250, size, IN, { bold: true, lead: 1.16, max: 6 }); const line = lineOf(p); if (line) { k.say(line, M, y + 4, 26, { color: GREY }); y += 44; } if (p.photo) await picture(k.c, p.photo, M, y + 20, IN, 560, 22).then(() => { y += 620; }).catch(() => {});
  const foot = H - 110; const room = p.url ? 210 : 30; const list = p.points.slice(0, 8); if (list.length) { k.rule(M, y + 10, IN); y += 40; }
  for (const t of list) { const l = k.wrap(t, 28, false, IN - 42, 5); if (y + l.length * 41 > foot - room - 60) break; mark(k.c, M, y + 6, 0, 6); y = k.para(t, M + 42, y + 36, 28, IN - 42, { max: 5, lead: 1.45 }) - 10; }
  if (words && p.words) { y += 26; mark(k.c, M, y + 6, k.wrap(p.words, 28, false, IN - 42, 10).length * 41); y = k.para(p.words, M + 42, y + 36, 28, IN - 42, { max: 10, lead: 1.45 }); }
  if (p.topics && foot - room - y > 620) { k.names(p.topics, W / 2 - 250, y + 30, 500); y += 540; }
  // What is left of the sheet is for your pen.
  const free = foot - room - y; if (free > 170) { const g = 34, rows = Math.floor((free - 100) / g); k.say('Appunti', M, y + 62, 21, { color: SOFT }); k.dots(M + 2, y + 92, IN - 6, rows, g); }
  if (p.url) { k.rule(M, foot - 168, IN); k.code(p.url, W - M - 130, foot - 130, 130); k.say('L’originale', M, foot - 88, 24, { bold: true }); const e = k.para(p.url, M, foot - 52, 20, IN - 180, { color: GREY, max: 2 }); k.link(M, foot - 78, IN - 180, e - foot + 78, p.url); }
  return seal(k);
}

/** The press review of a collection: the cover with the list, then the discoveries, as many as fit on each sheet. */
export async function drawReview(list, { title, words = false, now = Date.now(), onPage } = {}) {
  await ready(); const [W, H] = SIZE.page; const M = 110, IN = W - 2 * M, foot = H - 110; const pages = []; let last = null; const close = async () => { if (!last) return; pages.push(await seal(last, 0.86)); last = null; await onPage?.(pages.length, total); }; const open = async () => { await close(); last = pen(W, H, FINE); return last; };
  // First where each one goes, to write the page next to its title.
  let total = 0; const probe = pen(10, 10); const tall = p => { const t = probe.wrap(p.title, 32, true, IN - 190, 3).length * 39; const pts = p.points.slice(0, 3).reduce((n, x) => n + probe.wrap(x, 24, false, IN - 190 - 34, 3).length * 35 + 8, 0); const w = words && p.words ? probe.wrap(p.words, 24, false, IN - 190 - 34, 5).length * 35 + 14 : 0; return Math.max(p.url ? 190 : 110, t + 46 + pts + w + 20) + 62; };
  const rows = 26, covers = 1 + Math.ceil(Math.max(0, list.length - 20) / rows); let at = covers, y = 190; const where = list.map(p => { const h = tall(p); if (y + h > foot && y > 190) { at++; y = 190; } const r = { page: at, y }; y += h; return r; });
  total = at + 1; let left = list.length, n = 0;
  for (let c = 0; c < covers; c++) { const k = await open(); top(k, M, W, c ? title : ''); let b = 230; if (!c) { b = k.para(title, M, 420, 84, IN, { bold: true, lead: 1.1, max: 3 }); k.say(`${list.length} ${list.length === 1 ? 'scoperta' : 'scoperte'}, ${day(now)}`, M, b + 6, 28, { color: GREY }); b += 110; }
    for (let j = 0; j < (c ? rows : 20) && left; j++, left--, n++) { const p = list[n]; if (j) k.rule(M, b - 36, IN); k.para(p.title, M, b, 24, IN - 120, { max: 1 }); k.say(String(where[n].page + 1), W - M, b, 24, { color: GREY, align: 'right' }); b += 52; } }
  let k = null; for (const [j, p] of list.entries()) { const w = where[j]; while (pages.length + 1 <= w.page) { k = await open(); top(k, M, W, title); k.say(`${pages.length + 1} di ${total}`, W / 2, H - 62, 19, { color: SOFT, align: 'center' }); }
    let b = w.y; if (b > 190) k.rule(M, b - 34, IN); b = k.para(p.title, M, b + 32, 32, IN - 190, { bold: true, lead: 1.22, max: 3 }); const line = lineOf(p); if (line) k.say(line, M, b + 2, 22, { color: GREY }); b += 28;
    for (const t of p.points.slice(0, 3)) { mark(k.c, M, b - 1, 0, 5); b = k.para(t, M + 34, b + 26, 24, IN - 224, { max: 3, lead: 1.45 }) - 18; }
    if (words && p.words) { mark(k.c, M, b + 6, k.wrap(p.words, 24, false, IN - 224, 5).length * 35); k.para(p.words, M + 34, b + 30, 24, IN - 224, { max: 5, lead: 1.45 }); }
    if (p.url) { k.code(p.url, W - M - 128, w.y + 6, 128); k.link(M, w.y, IN - 190, 60, p.url); } }
  await close(); return pages;
}

// ---- files --------------------------------------------------------------------------------------------------------

const blobOf = (canvas, type, q) => new Promise((ok, no) => canvas.toBlob(b => (b ? ok(b) : no(new Error('image'))), type, q));
/** A finished sheet: its picture, the words and the links. The canvas is let go at once. */
async function seal(k, q = 0.9) { const out = { blob: await blobOf(k.canvas, 'image/jpeg', q), width: k.width, height: k.height, pw: k.canvas.width, ph: k.canvas.height, words: k.words, links: k.links }; k.canvas.width = k.canvas.height = 0; return out; }
export const pictureFile = (sheet, name) => new File([sheet.blob], name, { type: 'image/jpeg' });
/** The same picture as a PNG, the only kind that can be copied. */
export async function asPng(sheet) { const b = await createImageBitmap(sheet.blob); const c = Object.assign(document.createElement('canvas'), { width: b.width, height: b.height }); c.getContext('2d').drawImage(b, 0, 0); b.close?.(); return blobOf(c, 'image/png'); }
export async function pdfFile(sheets, name, title) { const { makePdf } = await import('./pdf.js'); const pages = []; for (const k of sheets) pages.push({ ...k, jpeg: new Uint8Array(await k.blob.arrayBuffer()) }); return new File([makePdf(pages, { title })], name, { type: 'application/pdf' }); }
/** To the printer: the sheets alone on the paper, at full size. */
export function printPages(urls) {
  return new Promise(done => { const box = Object.assign(document.createElement('div'), { className: 'printOnly' }); const end = () => { window.removeEventListener('afterprint', end); box.remove(); document.documentElement.classList.remove('printing'); done(); };
    Promise.all(urls.map(u => { const i = new Image(); i.src = u; i.alt = ''; box.append(i); return i.decode().catch(() => {}); })).then(() => { document.body.append(box); document.documentElement.classList.add('printing'); window.addEventListener('afterprint', end); window.print(); setTimeout(end, 120_000); }); });
}
