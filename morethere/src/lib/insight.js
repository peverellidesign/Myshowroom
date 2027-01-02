// What can be measured on a discovery, for the drawings on its page (Insight.jsx): how long it takes, whether it is still
// fresh, how far it is, whether it costs the same, its colours, the article's own figure. One language, the dot: one minute,
// one day, one per cent. Only real data, on this one discovery: nothing is estimated, nothing is likened to your other saves
// (only counted: the first of its city),
// and when there is nothing certain to draw, nothing is drawn. Fixed rules, no AI.
import { fold } from './text.js';
import { ownWords } from './why.js';
import { clearTheme, themesTouched } from './interests.js';
import { cityOfItem } from './atlas.js';
import { placeOf, groupOfPlace, atPlace } from './crossings.js';
import { metresBetween } from './spots.js';

const DAY = 864e5;
const GOLDEN = Math.PI * (3 - Math.sqrt(5));
const textOf = i => `${i.title || ''} ${ownWords(i.note)}`;
const pointsOf = i => String(i.note || '').split('\n').filter(l => l.trim().startsWith('• ')).map(l => l.trim().slice(2));

/** `n` seats laid like the seeds of a sunflower, from the centre outwards, in a disc of radius `r`. */
export function seats(n, r, gap = 34) {
  const c = Math.min(r / Math.sqrt(Math.max(1, n)), gap);
  return { dot: Math.min(c * 0.34, 6.5), at: Array.from({ length: n }, (_, k) => { const d = c * Math.sqrt(k + 0.5), a = k * GOLDEN; return [d * Math.cos(a), d * Math.sin(a)]; }) };
}

/** Where a discovery is, when its words say it. «La Roma vince» is a team, not a city. */
export const whereIs = (item, known = []) => cityOfItem(item, known) || (themesTouched(textOf(item)).includes('sport') ? '' : placeOf({ title: item.title }, known));

// ---- how long it takes -------------------------------------------------------------------------------------------

const ASK = { read: 'Per leggerla', watch: 'Per guardarla', cook: 'Per prepararla' };
const spell = m => { const h = Math.floor(m / 60), r = m % 60; return m < 60 ? (m === 1 ? '1 minuto' : `${m} minuti`) : `${h === 1 ? '1 ora' : `${h} ore`}${r ? ` e ${r}` : ''}`; };
/** { minutes, strong, small }: the article's length, the video's, the recipe's. Or null. */
export function takesOf(item, facts = null) {
  let { kind, minutes, seconds, words } = facts || {};
  if (!minutes) for (const p of pointsOf(item)) { const m = p.match(/^(Tempo|Durata): (?:(\d+) h)? ?(?:(\d+) min)?$/); if (m && (m[2] || m[3])) { kind = m[1] === 'Tempo' ? 'cook' : 'watch'; minutes = Number(m[2] || 0) * 60 + Number(m[3] || 0); } }
  if (!ASK[kind] || !(minutes > 0) || minutes > 300) return null;
  return { kind, minutes, strong: seconds ? `${seconds} secondi` : spell(minutes), small: words ? `${ASK[kind]}: sono ${words.toLocaleString('it-IT')} parole` : ASK[kind] };
}

// ---- how fresh it is ---------------------------------------------------------------------------------------------

/** TikTok, Instagram and X write the moment of publication inside the post's own number. */
export function postedAt(url, now = Date.now()) {
  const u = String(url || ''); let t = 0;
  try {
    const tt = u.match(/tiktok\.com\/.*?\/(?:video|photo)\/(\d{17,20})/i); if (tt) t = Number(BigInt(tt[1]) >> 32n) * 1000;
    const ig = u.match(/instagram\.com\/(?:[\w.]+\/)?(?:p|reel|reels|tv)\/([\w-]{11})(?:[/?#]|$)/i); if (ig) { const A = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_'; let n = 0n; for (const c of ig[1]) n = n * 64n + BigInt(A.indexOf(c)); t = Number((n >> 23n) + 1314220021721n); }
    const x = u.match(/(?:twitter|x)\.com\/\w+\/status\/(\d{17,20})/i); if (x) t = Number((BigInt(x[1]) >> 22n) + 1288834974657n);
  } catch { t = 0; }
  return t > Date.UTC(2011, 7, 1) && t <= now + 36e5 ? t : 0;
}
const midnight = t => { const d = new Date(t); d.setHours(0, 0, 0, 0); return d; };
const daysFrom = (a, b) => Math.round((midnight(b) - midnight(a)) / DAY);
const dayOf = (t, now) => new Date(t).toLocaleDateString('it-IT', { day: 'numeric', month: 'long', ...(now - t > 300 * DAY ? { year: 'numeric' } : {}) }).replace(/^1 /, '1º ');
const on = s => (/^(8|11) /.test(s) ? `l’${s}` : `il ${s}`), ofDay = s => (/^(8|11) /.test(s) ? `dell’${s}` : `del ${s}`);
export function agoOf(days, from, now) {
  if (days <= 0) return 'Oggi'; if (days === 1) return 'Ieri'; if (days < 60) return `${days} giorni fa`;
  const a = new Date(from), b = new Date(now); let m = (b.getFullYear() - a.getFullYear()) * 12 + b.getMonth() - a.getMonth(); if (b.getDate() < a.getDate()) m--;
  if (m < 24) return m === 12 ? 'Un anno fa' : `${m} mesi fa`; const y = Math.floor(m / 12); return `${y} anni fa`;
}
/**
 * The calendar from the day it came out to today: a dot a day (a row a week), then a dot a month (a row a year).
 * { cols, rows, cells: [{ k, in, mark }], strong, small }; marks: out, saved, news, today. Or null when nobody knows the day.
 */
export function ageOf(item, { facts = null, updates = [], now = Date.now() } = {}) {
  const memory = !item.url && item.memory_date ? Date.parse(`${item.memory_date}T12:00:00`) : 0; const out = memory || facts?.published || postedAt(item.url, now); if (!out || out > now + DAY) return null;
  const made = Date.parse(item.created_at || '') || Number(item.created) || 0; const days = Math.max(0, daysFrom(out, now)); const saved = !memory && made ? Math.max(0, daysFrom(out, made)) : -1; if (days > 365 * 20) return null;
  const late = updates.filter(u => u.at > out + 36e5 && u.at <= now + 36e5); const marks = [{ t: out, mark: 'out' }, ...(saved > 0 ? [{ t: made, mark: 'saved' }] : []), ...late.map(u => ({ t: u.at, mark: 'news', update: u })), ...(days ? [{ t: now, mark: 'today' }] : [])];
  const small = days <= 119; const a = new Date(out), b = new Date(now); const first = small ? (a.getDay() + 6) % 7 : a.getMonth(); const cols = small ? 7 : 12; const span = small ? days : (b.getFullYear() - a.getFullYear()) * 12 + b.getMonth() - a.getMonth();
  const seat = t => first + (small ? daysFrom(out, t) : (new Date(t).getFullYear() - a.getFullYear()) * 12 + new Date(t).getMonth() - a.getMonth()); const rows = Math.ceil((first + span + 1) / cols); const cells = Array.from({ length: rows * cols }, (_, k) => ({ k, in: k >= first && k <= first + span, mark: '' }));
  for (const m of marks) { const c = cells[seat(m.t)]; if (c && c.mark !== 'out') Object.assign(c, { mark: m.mark, t: m.t, update: m.update }); }
  const when = on(dayOf(out, now)); const news = late.length; const after = saved < 0 ? '' : saved === 0 ? ', salvata lo stesso giorno' : saved === 1 ? ', salvata il giorno dopo' : `, salvata ${saved < 60 ? `${saved} giorni` : agoOf(saved, out, made).replace(' fa', '').toLowerCase()} dopo`;
  return { kind: memory ? 'memory' : 'out', unit: small ? 'un giorno' : 'un mese', cols, rows, cells, days, news, strong: agoOf(days, out, now), small: memory ? `Il ricordo è ${ofDay(dayOf(out, now))}` : news ? `Uscita ${when}, con ${news === 1 ? 'una novità' : `${news} novità`} da allora` : `Uscita ${when}${after}`, from: out };
}

// ---- how far it is -----------------------------------------------------------------------------------------------

const WINDS = ['nord', 'nord-est', 'est', 'sud-est', 'sud', 'sud-ovest', 'ovest', 'nord-ovest'];
const RINGS = [0.5, 1, 2, 3, 5, 10, 15, 20, 30, 50, 75, 100, 150, 200, 300, 400, 600, 900];
/** From you to it, as the crow flies: { m, turn (radians from north), near, range (km), strong, small }. */
export function awayOf(from, to, { label = '', exact = false } = {}) {
  if (!from || !to || [from.lat, from.lng, to.lat, to.lng].some(v => !Number.isFinite(v))) return null;
  const m = metresBetween(from, to); const km = m / 1000; if (!exact && km < 3) return null; // the town you are in
  const r = Math.PI / 180, dl = (to.lng - from.lng) * r; const turn = Math.atan2(Math.sin(dl) * Math.cos(to.lat * r), Math.cos(from.lat * r) * Math.sin(to.lat * r) - Math.sin(from.lat * r) * Math.cos(to.lat * r) * Math.cos(dl));
  const near = km < 750; const range = RINGS.find(x => x >= km * 1.2) || 900; const wind = WINDS[Math.round(((turn / (2 * Math.PI)) * 8 + 8)) % 8];
  const strong = km < 1 ? `${Math.max(50, Math.round(m / 50) * 50)} m` : km < 10 ? `${km.toLocaleString('it-IT', { maximumFractionDigits: 1 })} km` : `${Math.round(km).toLocaleString('it-IT')} km`;
  const walk = exact && km <= 3 ? Math.max(1, Math.round((m * 1.3) / 80)) : 0;
  return { m, turn, near, range, strong, small: walk ? `Circa ${walk === 1 ? 'un minuto' : `${walk} minuti`} a piedi, verso ${wind}` : `In linea d’aria da ${label || 'dove sei'}, verso ${wind}` };
}

// ---- what it costs now -------------------------------------------------------------------------------------------

const readMoney = s => { const m = String(s || '').match(/^([\d.,]+)\s*(€|[A-Z]{3})$/); if (!m) return null; const dec = m[1].match(/[.,](\d{1,2})$/); const n = Number(dec ? `${m[1].slice(0, -dec[0].length).replace(/[.,]/g, '')}.${dec[1]}` : m[1].replace(/[.,]/g, '')); return n > 0 ? { n, cur: m[2] === '€' ? 'EUR' : m[2] } : null; };
const showMoney = (n, cur) => n.toLocaleString('it-IT', { style: 'currency', currency: cur, minimumFractionDigits: Number.isInteger(n) ? 0 : 2, maximumFractionDigits: 2 });
/** The price in your note against the one on the page today: a hundred dots then, those of now lit. Or null. */
export function priceOf(item, facts = null) {
  const then = readMoney(pointsOf(item).map(p => p.match(/^Prezzo: (.+)$/)?.[1]).find(Boolean)); if (!then || !facts?.price || facts.currency !== then.cur) return null;
  const pct = Math.round((facts.price / then.n) * 100); if (pct > 400 || pct < 10) return null; // another thing is on that page now
  const strong = showMoney(facts.price, then.cur), d = facts.price - then.n; if (Math.abs(d) < 0.005) return { kind: 'same', total: 100, on: 100, strong, small: 'Il prezzo non è cambiato' };
  const diff = showMoney(Math.abs(d), then.cur); return { ...grown(d > 0 ? Math.max(101, pct) : Math.min(99, pct), strong, `${diff} in ${d > 0 ? 'più' : 'meno'}: prima era ${showMoney(then.n, then.cur)}`) };
}

// ---- a figure the article itself gives --------------------------------------------------------------------------

const MONTHS = ['gennaio', 'febbraio', 'marzo', 'aprile', 'maggio', 'giugno', 'luglio', 'agosto', 'settembre', 'ottobre', 'novembre', 'dicembre'];
const num = s => Number(String(s).replace(/\s/g, '').replace(/\.(?=\d{3}(\D|$))/g, '').replace(',', '.'));
const it = n => n.toLocaleString('it-IT', { maximumFractionDigits: 1 });
const clip = (s, n = 64) => { const t = String(s).replace(/\s+/g, ' ').trim(); return t.length > n ? `${t.slice(0, n - 1).replace(/\s+\S*$/, '')}…` : t; };
const upper = s => s.charAt(0).toUpperCase() + s.slice(1);
const GROW = /\b(cresc\w*|aument\w*|sal(?:e|gono|ita|iti|ito)|rialz\w*|in più|guadagn\w*|balz\w*|increment\w*)(?!\p{L})/iu;
const FALL = /\b(cal(?:a|ano|o|ato|ata|ati)|scend\w*|sces[aoie]|diminu\w*|ribass\w*|in meno|perd(?:e|ono|ita)|croll\w*|ridu\w*|ridott\w*|fless\w*)(?!\p{L})/iu;
const NOT_A_PART = /\b(scont\w*|tass[oi]|interess\w*|iva|probabilit\w*|inflazione|rendiment\w*|cashback|alcol)(?!\p{L})/iu;

/** The one figure worth drawing: { kind, total, on: how many are lit (from the centre) or `marks`, strong, small, unit }. Or null. */
export function figureOf(item, now = Date.now()) {
  const points = String(item.note || '').split('\n').filter(l => l.trim().startsWith('• ')).map(l => l.trim().slice(2)); const lines = [...points, item.title || ''];
  // One clause at a time («Ricavi +12%; utile in calo»), so that a word never changes another number's meaning.
  const clauses = lines.flatMap(l => l.split(/(?<!\d)[,;:.]\s+|[,;:.]\s+(?!\d)|\s[–—-]\s|\s(?:ma|mentre)\s/)).map(c => c.trim()).filter(Boolean);

  const when = points.map(p => p.match(/^Quando:\s*(.*)$/)).find(Boolean)?.[1];
  if (when) { const m = when.toLowerCase().match(new RegExp(`(\\d{1,2})[°º]?\\s+(${MONTHS.join('|')})(?:\\s+(20\\d{2}))?`));
    if (m) { const today = new Date(now); today.setHours(0, 0, 0, 0); const day = new Date(Number(m[3]) || today.getFullYear(), MONTHS.indexOf(m[2]), Number(m[1])); const left = Math.round((day - today) / DAY);
      if (left >= 1 && left <= 366) return { kind: 'days', total: left, marks: [left - 1], strong: left === 1 ? 'Domani' : `Tra ${left} giorni`, small: upper(clip(when)), unit: 'un giorno' }; } }

  for (const l of points) { const m = l.match(/^Valutazione:?\s*(\d(?:[.,]\d+)?)\s?\/\s?(5|10)(?:\s*\(([\d.]+) recensioni\))?/i); const v = m && num(m[1]);
    if (m && v > 0 && v <= Number(m[2])) return { kind: 'rating', total: 50, on: Math.round((v / Number(m[2])) * 50), strong: `${it(v)} su ${m[2]}`, small: m[3] ? `Da ${Number(num(m[3])).toLocaleString('it-IT')} recensioni` : 'La valutazione di chi c’è stato' }; }

  for (const c of clauses) { // «passa da 12 a 18 milioni»: a change, never a range of prices or hours
    const m = c.match(/\b(passa\w*|sal(?:e|gono|ito|ita|iti)|cresc\w*|aument\w*|scend\w*|sces[aoie]|cal(?:a|ano|ato|ata|ati))\b.{0,24}?\bda(?:l|ll[’'])?\s?(\d[\d.,]*)\s?(%)?.{0,14}?\sa(?:l|ll[’'])?\s?(\d[\d.,]*)\s?(%|milioni|miliardi|mila|euro|€)?/i);
    if (m) { const a = num(m[2]), b = num(m[4]); if (a > 0 && b > 0 && a !== b && b / a <= 5) return grown(Math.round((b / a) * 100), `Da ${m[2]}${m[3] || (m[5] === '%' ? '%' : '')} a ${m[4]}${m[5] ? (m[5] === '%' ? '%' : ` ${m[5]}`) : ''}`, clip(c)); } }

  for (const c of clauses) { if (NOT_A_PART.test(c)) continue; const m = c.match(/([+−–-])?\s?(\d{1,3}(?:[.,]\d+)?)\s?%(?:\s+(?:(di|del|dei|degli|delle|della|dello)\s+|(dell[’'])\s*)(\p{L}[^()]*))?/iu); if (!m || (c.match(/%/g) || []).length > 1) continue;
    const v = num(m[2]); const verb = m[5] ? c.slice(0, m.index) : c; // «il 15% dei clienti perde il bagaglio» is a share, not a fall
    const up = m[1] === '+' || (!m[1] && GROW.test(verb)), down = (!!m[1] && m[1] !== '+') || (!m[1] && FALL.test(verb)); if (!v || (up && down)) continue;
    if (up && v <= 400) return grown(Math.round(100 + v), `+${it(v)}%`, clip(c)); if (down && v < 100) return grown(Math.round(100 - v), `−${it(v)}%`, clip(c));
    if (m[5] && v <= 100) return { kind: 'share', total: 100, on: Math.max(1, Math.round(v)), strong: `${it(v)}%`, small: clip(m[3] ? `${m[3]} ${m[5]}` : `${m[4]}${m[5]}`) }; }

  for (const c of clauses) { const m = c.match(/(?:^|[^\d.,])(\d{1,2})\s+(?:\p{L}+\s+){0,2}?su\s+(10|100|[2-9]|[12]\d)(?![\d.,]|\s*(?:stelle|euro|€|metri|m\b|cm|km))/u); const a = m && Number(m[1]), b = m && Number(m[2]);
    if (m && a >= 1 && a < b && !/\b(vot\w*|valutazion\w*|stelle|punteggi\w*)\b/i.test(c)) return { kind: 'share', total: b, on: a, strong: `${a} su ${b}`, small: clip(c) }; }

  const y0 = new Date(now).getFullYear(); const years = new Map(); // «Dal 1962», «fondata nel 1927»: a year, not an amount
  for (const l of lines) for (const m of l.matchAll(/\b(?:nel|dal|del|sin dal|fin dal|anno|since|in|from)\s+(1[2-9]\d{2}|20\d{2})\b(?!\s*(?:euro|€|persone|metri|m\b|mq|km|posti|volte|copie|pezzi|dipendenti|abitanti)|[.,]\d)/gi)) { const y = Number(m[1]); if (y <= y0 && !years.has(y)) years.set(y, l); }
  const old = Math.min(...years.keys());
  if (Number.isFinite(old) && y0 - old >= 12) { const span = y0 - old, each = span > 400 ? 10 : 1, n = Math.floor(span / each) + 1; return { kind: 'years', total: n, marks: [...new Set([...years.keys()].map(y => Math.min(n - 1, Math.floor((y - old) / each))))], strong: String(old), small: `${span} anni fa`, unit: each === 1 ? 'un anno' : 'dieci anni' }; }
  return null;
}
// A hundred dots before; after, those that came or went, out on the rim.
function grown(now, strong, small) { return now > 100 ? { kind: 'more', total: now, on: 100, strong, small } : { kind: 'less', total: 100, on: now, strong, small }; }

// ---- what it is about, its light, how new it is ------------------------------------------------------------------

/** The page's own names and things with how often they return, the one it is about first: [{ w, n, s }]. Or null. */
export const topicsFor = facts => { const t = (facts?.topics || []).filter(x => x?.w && x.n > 1).slice(0, 5); return t.length >= 3 ? t : null; };
/** Where each name of a page goes: a cluster with a dot a mention, side by side without touching, in a square of `size`. */
export function clusters(list, size = 280) {
  const half = size / 2; let gap = Math.min(11, Math.sqrt(15500 / list.reduce((n, x) => n + x.n + 5, 0))); let best = null; // together they fill the square, whatever the length of the page
  const over = (p, q) => Math.min(p.hw + q.hw - Math.abs(p.x - q.x), p.hh + q.hh - Math.abs(p.y - q.y));
  for (let tries = 0; tries < 14; tries++, gap *= 0.93) { // too tight: a little smaller, and again
    const l = list.map((x, k) => { const label = x.w.length > 17 ? `${x.w.slice(0, 16).trim()}…` : x.w; const r = gap * Math.sqrt(x.n) + gap * 0.4; const a = k * 2.2 - 0.5; return { ...x, label, gap, r, hw: Math.max(r, label.length * 3.3) + 5, hh: r + 12, x: k ? Math.cos(a) * 70 : 0, y: k ? Math.sin(a) * 70 : 0 }; });
    for (let t = 0; t < 400; t++) {
      if (t < 320) for (const n of l) { n.x *= 0.985; n.y *= 0.985; }
      for (let i = 0; i < l.length; i++) for (let j = i + 1; j < l.length; j++) { const p = l[i], q = l[j]; const ox = p.hw + q.hw - Math.abs(p.x - q.x), oy = p.hh + q.hh - Math.abs(p.y - q.y); if (ox <= 0 || oy <= 0) continue; const m = p.n / (p.n + q.n); // the smaller one gives way
        if (ox < oy * 1.15) { const s = (q.x >= p.x ? 1 : -1) * ox * 0.5; p.x -= s * (1 - m); q.x += s * m; } else { const s = (q.y >= p.y ? 1 : -1) * oy * 0.5; p.y -= s * (1 - m); q.y += s * m; } }
      for (const n of l) { n.x = Math.max(n.hw - half, Math.min(half - n.hw, n.x)); n.y = Math.max(n.hh - half, Math.min(half - n.hh, n.y)); } }
    const worst = Math.max(...l.flatMap((p, i) => l.slice(i + 1).map(q => over(p, q)))); if (!best || worst < best.worst) best = { worst, l }; if (worst < 4) break; }
  return best.l;
}
/** The light matters where you go to look: a view, a beach, a square. Not at a table, unless it is out in the open, nor in the news about a town. */
export const wantsLight = item => { const g = groupOfPlace(item); if (g === 'see') return true; if (g) return /terrazz|rooftop|belvedere|panoram|vista|spiaggi|giardin|sul lago|sul mare/.test(fold(`${item.title} ${ownWords(item.note)}`)); return item.category === 'Luoghi' || (!!item.spot && !item.url); };
/** The first of its city, or of its source, among many: { strong, small, n, after }. `after` is how many of the same came later. Or null. */
export function firstOf(item, items, { place = '', known = [] } = {}) {
  const n = items.length; if (n < 20 || !Number.isFinite(item.created)) return null; const first = same => { const l = items.filter(i => i.id !== item.id && same(i)); return l.every(i => i.created > item.created) ? l.length : -1; };
  const line = a => (a === 1 ? 'Poi ne è arrivata un’altra' : a ? `Poi ne sono arrivate altre ${a}` : `Su ${n} che hai salvato`);
  if (place) { const a = first(i => cityOfItem(i, known) === place); if (a >= 0) return { strong: `La prima ${atPlace(place)}`, small: line(a), n, after: a }; }
  const host = h => { try { return new URL(h?.url || '').hostname.replace(/^(www|m|web|amp)\./, ''); } catch { return ''; } }; const own = item.url && host(item); const seen = new Map(); for (const i of items) { const h = host(i); if (h) seen.set(h, (seen.get(h) || 0) + 1); }
  // A new source says something only to those who come back to the same ones.
  seen.delete(own); if (own && seen.size && [...seen.values()].filter(v => v === 1).length <= seen.size * 0.4) { const a = first(i => host(i) === own); if (a >= 0) return { strong: `La prima da ${own}`, small: line(a), n, after: a }; }
  return null;
}

// ---- all of it -----------------------------------------------------------------------------------------------------

/** Colours matter in a photo of yours, in a thing to buy, in design, fashion and art: not in the news. */
export const wantsColours = item => !!item.image_path && ((!item.url && item.category === 'Foto') || ['design', 'moda', 'arte'].includes(clearTheme(textOf(item))) || pointsOf(item).some(p => /^(Prezzo|Marca): /.test(p)));

/**
 * @param item  the open discovery; facts: what its page states (api.pageFacts); updates: the news that followed [{ at, title, url }]
 * @param friends [{ p, items }] with what each one shows you: counted only for a town, which is a fact and not a likeness
 * @returns { topics, light, first, takes, age, price, figure, place, colours, circle }, each null when there is nothing certain to draw
 */
export function insightOf(item, { items = [], friends = [], known = [], facts = null, updates = [], now = Date.now() } = {}) {
  const place = whereIs(item, known); const key = fold(place); const here = i => fold(`${i.title} ${i.collection || ''} ${i.town || ''}`).includes(key) && cityOfItem(i, known) === place;
  const there = place && cityOfItem(item, known) === place ? friends.map(({ p, items: theirs = [] }) => ({ p, n: theirs.filter(here).length })).filter(f => f.n).sort((a, b) => b.n - a.n).slice(0, 5) : [];
  const circle = there.length ? { place, you: new Set([item.id, ...items.filter(here).map(i => i.id)]).size, friends: there } : null;
  return { topics: topicsFor(facts), light: !!place && wantsLight(item), first: firstOf(item, items, { place: cityOfItem(item, known), known }), takes: takesOf(item, facts), age: ageOf(item, { facts, updates, now }), price: priceOf(item, facts), figure: figureOf(item, now), place, colours: wantsColours(item), circle };
}
