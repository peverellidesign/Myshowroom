// What a discovery looks like next to everything else you keep: the drawings on its page (Insight.jsx). One language,
// the dot: one discovery, one year, one day, one per cent. Only real data, read on the phone: nothing is estimated, nothing
// is asked to the internet, and when there is nothing certain to draw, nothing is drawn. Fixed rules, no AI.
import { fold } from './text.js';
import { relatedItems, ownWords } from './why.js';
import { clearTheme, themesTouched, THEMES } from './interests.js';
import { cityOfItem } from './atlas.js';
import { placeOf } from './crossings.js';

const DAY = 864e5;
const GOLDEN = Math.PI * (3 - Math.sqrt(5));
const at = i => (typeof i.created === 'number' ? i.created : Date.parse(i.created_at || i.created || '') || 0);
const textOf = i => `${i.title || ''} ${ownWords(i.note)}`;
// Collections that say nothing on what is inside them.
const LOOSE = /^(idee|inbox|da vedere|varie|vari|salvati|preferiti|note|link|altro|misto|generale)$/i;

/** `n` seats laid like the seeds of a sunflower, from the centre outwards, in a disc of radius `r`. */
export function seats(n, r, gap = 34) {
  const c = Math.min(r / Math.sqrt(Math.max(1, n)), gap);
  return { dot: Math.min(c * 0.34, 6.5), at: Array.from({ length: n }, (_, k) => { const d = c * Math.sqrt(k + 0.5), a = k * GOLDEN; return [d * Math.cos(a), d * Math.sin(a)]; }) };
}

/** Where a discovery is, when its words say it. «La Roma vince» is a team, not a city. */
export const whereIs = (item, known = []) => cityOfItem(item, known) || (themesTouched(textOf(item)).includes('sport') ? '' : placeOf({ title: item.title }, known));

/** What it shares with others, the surest first: a place, the collection you chose for it, a clear theme. */
export function groupOf(item, items, known = []) {
  const others = items.filter(i => i.id !== item.id); const place = cityOfItem(item, known); const key = fold(place); const theme = clearTheme(textOf(item));
  const ways = [
    place && { kind: 'place', label: place, has: i => fold(`${i.title} ${i.collection || ''} ${i.town || ''}`).includes(key) && cityOfItem(i, known) === place },
    item.collection && !LOOSE.test(item.collection.trim()) && { kind: 'collection', label: item.collection, has: i => i.collection === item.collection },
    theme && { kind: 'theme', label: THEMES.find(t => t.id === theme).label, has: i => clearTheme(textOf(i)) === theme },
  ].filter(Boolean);
  for (const w of ways) if (others.filter(w.has).length >= 2) return w;
  return null;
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

  for (const c of clauses) { if (NOT_A_PART.test(c)) continue; const m = c.match(/([+−–-])?\s?(\d{1,3}(?:[.,]\d+)?)\s?%(?:\s+(di|del|dei|degli|delle|della|dello|dell[’'])\s*(\p{L}[^()]*))?/iu); if (!m || (c.match(/%/g) || []).length > 1) continue;
    const v = num(m[2]); const up = m[1] === '+' || (!m[1] && GROW.test(c)), down = (!!m[1] && m[1] !== '+') || (!m[1] && FALL.test(c)); if (!v || (up && down)) continue;
    if (up && v <= 400) return grown(Math.round(100 + v), `+${it(v)}%`, clip(c)); if (down && v < 100) return grown(Math.round(100 - v), `−${it(v)}%`, clip(c));
    if (m[3] && v <= 100) return { kind: 'share', total: 100, on: Math.max(1, Math.round(v)), strong: `${it(v)}%`, small: clip(`${m[3]}${/[’']$/.test(m[3]) ? '' : ' '}${m[4]}`) }; }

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

// ---- all of it -----------------------------------------------------------------------------------------------------

/**
 * @param item  the open discovery; items: all of yours; friends: [{ p, items }] with what each one shows you
 * @returns { memory, time, circle, figure, place }, each null when there is nothing certain to draw
 */
export function insightOf(item, { items = [], friends = [], known = [], now = Date.now() } = {}) {
  const mine = items.some(i => i.id === item.id) ? items : [...items, item]; const all = [...mine].sort((a, b) => at(a) - at(b) || (a.id < b.id ? -1 : 1));
  const group = groupOf(item, all, known); const near = relatedItems(item, all, Infinity); const close = new Set(near.map(i => i.id));
  const lit = new Set([item.id, ...close, ...(group ? all.filter(group.has).map(i => i.id) : [])]); const rows = all.filter(i => lit.has(i.id));
  // From six discoveries on there is a shape. With thousands, the latest ones and the ones that matter here.
  const shown = all.length > 1200 ? all.filter((i, k) => lit.has(i.id) || k >= all.length - 1200) : all;
  const memory = all.length >= 6 ? { total: all.length, n: lit.size - 1, group, list: shown.map(i => ({ item: i, on: lit.has(i.id), close: close.has(i.id), me: i.id === item.id })) } : null;
  const dated = rows.filter(at); const spread = dated.length ? at(dated.at(-1)) - at(dated[0]) : 0;
  const time = dated.length >= 4 && spread >= 14 * DAY && at(item) ? { rows: dated.map((i, k) => ({ item: i, t: at(i), n: k + 1, me: i.id === item.id })), now: Math.max(now, at(dated.at(-1))), group } : null;
  const there = friends.map(({ p, items: theirs = [] }) => { const ids = new Set(relatedItems(item, theirs, Infinity).map(i => i.id)); if (group && group.kind !== 'collection') theirs.filter(group.has).forEach(i => ids.add(i.id)); return { p, n: ids.size }; }).filter(f => f.n).sort((a, b) => b.n - a.n).slice(0, 5);
  const circle = there.length ? { you: lit.size, friends: there, group } : null;
  return { memory, time, circle, figure: figureOf(item, now), place: whereIs(item, known) };
}

/** Your cities, with how many discoveries each: the dots on the globe. Worked out once for a list. */
const cache = new WeakMap();
export function citiesOf(items, known = []) { if (!cache.has(items)) { const m = new Map(); for (const i of items) { const c = cityOfItem(i, known); if (c) m.set(c, (m.get(c) || 0) + 1); } cache.set(items, m); } return cache.get(items); }
