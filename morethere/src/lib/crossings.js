// «Per te», the cards nobody else can make: they come from putting your discoveries next to those your friends
// share with you. No news, no internet, no AI: everything is worked out on the phone and nothing leaves it.
//   gap   what you have for a place and what a friend can add («4 posti dove mangiare a Lisbona» + where to sleep)
//   pair  you and a friend are both collecting the same place: make a space of it
import { fold } from './text.js';
import { CITIES } from './worldCities.js';
import { TASTE } from './places.js';
import { canonicalUrl, isDatedNews } from './foryou.js';

const MORE = ['Aprica', 'Livigno', 'Bormio', 'Cortina', 'Courmayeur', 'Cernobbio', 'Bellagio', 'Varenna', 'Lecco', 'Varese', 'Monza', 'Siena', 'Lucca', 'Matera', 'Ostuni', 'Alberobello', 'Polignano', 'Taormina', 'Siracusa', 'Cefalù', 'Trapani',
  'Olbia', 'Alghero', 'Sorrento', 'Positano', 'Amalfi', 'Capri', 'Ischia', 'Procida', 'Portofino', 'Sanremo', 'Sirmione', 'Mantova', 'Ferrara', 'Ravenna', 'Modena', 'Vicenza', 'Treviso', 'Udine', 'Assisi', 'Orvieto', 'Arezzo', 'Cortona', 'Urbino',
  'Sintra', 'Granada', 'Bilbao', 'Santorini', 'Mykonos', 'Creta', 'Formentera', 'Minorca', 'Maiorca', 'Tenerife', 'Osaka', 'Hanoi'];
// «Sofia» and «Santiago» are people too: never guessed from a title.
const NAMES = [...CITIES.map(c => c[0]), ...MORE].filter(n => !/^(Sofia|Santiago)$/.test(n));
const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const strip = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/’/g, "'");
// With its capital, as a whole word: «Porto» is not «il porto», nor «Porto Cervo».
const reOf = n => new RegExp(`(^|[^\\p{L}])${esc(strip(n))}(?![\\p{L}])${n === 'Porto' ? '(?!\\s+\\p{Lu})' : ''}`, 'u');
const RES = NAMES.map(n => [n, reOf(n)]);
const short = place => String(place || '').split(',')[0].trim();
/** The place a discovery is about: named in its title, else in its collection. `extra`: places you or friends are going to. */
export function placeOf(item, extra = []) {
  const res = [...extra.map(short).filter(p => p.length >= 3).map(p => [p, reOf(p)]), ...RES];
  for (const t of [item?.title, item?.collection]) {
    const s = strip(t); if (!s) continue; let best = null;
    // The nearest place named: «Sintra, vicino a Lisbona» is about Sintra.
    for (const [n, re] of res) { const m = re.exec(s); if (m && (!best || m.index < best.at)) best = { n, at: m.index }; }
    if (best) return best.n;
  }
  return '';
}
const WORDS = {
  sleep: [...TASTE.hotel, 'agriturismo', 'ostello', 'hostel', 'locanda', 'residenza', 'suite', 'glamping', 'airbnb', 'relais'],
  eat: [...TASTE.restaurant, ...TASTE.cafe, ...TASTE.bar, ...TASTE.sweets, 'ristoranti', 'trattorie', 'osterie', 'locali', 'mangiare', 'bistro', 'taverna', 'taberna', 'cervejaria', 'tapas'],
  see: [...TASTE.museum, ...TASTE.view, ...TASTE.nature, ...TASTE.sights, 'musei', 'mostre', 'visitare', 'vedere', 'miradouro', 'cattedrale', 'torre', 'quartiere', 'giardini', 'sentieri', 'tour'],
};
export const GROUPS = { eat: 'dove mangiare', sleep: 'dove dormire', see: 'cosa vedere' };
/** Where to sleep, where to eat or what to see; '' when the words do not say. A hotel with a restaurant is where to sleep. */
export function groupOfPlace(item) {
  const t = ` ${fold(item?.title || '').replace(/[^a-z0-9&]+/g, ' ')} `; const has = l => l.some(w => t.includes(` ${w} `));
  return ['sleep', 'eat', 'see'].find(g => has(WORDS[g])) || '';
}
// Somewhere to go, not a story on a town: an article counts only when it is about where to eat or sleep.
const isSpot = i => { const g = groupOfPlace(i); return isDatedNews(i) ? g === 'eat' || g === 'sleep' : !!g || i.category === 'Luoghi'; };
const uniq = list => { const s = new Set(); return list.filter(i => { const k = i.url ? canonicalUrl(i.url) : fold(i.title); return !s.has(k) && s.add(k); }); };
const byPlace = (items, extra) => { const m = new Map(); for (const i of uniq((items || []).filter(x => x?.title))) { const p = placeOf(i, extra); if (p && isSpot(i)) m.set(p, [...(m.get(p) || []), i]); } return m; };

/** How to say it: «a Lisbona», «ad Amsterdam», «al Cairo», «all’Avana». */
export const atPlace = p => (/^il /i.test(p) ? `al ${p.slice(3)}` : /^l['’]/i.test(p) ? `all’${p.slice(2)}` : /^a/i.test(p) ? `ad ${p}` : `a ${p}`);
export const haveLine = (n, group) => (group === 'see' ? (n === 1 ? 'una cosa da vedere' : `${n} cose da vedere`) : n === 1 ? `un posto ${GROUPS[group]}` : `${n} posti ${GROUPS[group]}`);

/**
 * The cards of the day, the most useful first: `people` your friends, `shared` { id: { items, share } }, `going` the
 * places you are in or going to, `spaces` the shared ones you have, `rest` url → is it resting or turned down.
 * Three discoveries on a place make it one you care about (one is enough when you are going there).
 */
export function crossCards({ items = [], shared = {}, people = [], going = [], spaces = [], rest = () => false, max = 6 } = {}) {
  const extra = going.map(short).filter(Boolean); const mine = byPlace(items, extra); const goes = p => extra.some(e => fold(e) === fold(p));
  const theirs = people.map(p => ({ p, share: shared[p.id]?.share || null, places: byPlace(shared[p.id]?.items, extra) }));
  const own = new Set(items.map(i => (i.url ? canonicalUrl(i.url) : fold(i.title || ''))));
  const places = [...mine].filter(([p, l]) => l.length >= 3 || goes(p)).sort((a, b) => goes(b[0]) - goes(a[0]) || b[1].length - a[1].length);
  const gaps = [], asks = [], pairs = [];
  for (const [place, list] of places) {
    const have = { eat: [], sleep: [], see: [] }; list.forEach(i => { const g = groupOfPlace(i); if (g) have[g].push(i); });
    const best = Object.keys(have).sort((a, b) => have[b].length - have[a].length)[0]; if (!have[best].length) continue;
    const missing = ['sleep', 'eat', 'see'].filter(g => !have[g].length); let found = 0;
    for (const group of missing) {
      // Who can add it: one discovery a kind, from the friend with most places there; how many others kept it too.
      const from = theirs.flatMap(t => (t.places.get(place) || []).filter(i => groupOfPlace(i) === group && !isDatedNews(i) && !own.has(i.url ? canonicalUrl(i.url) : fold(i.title))).map(i => ({ i, t, n: t.places.get(place).length })))
        .filter(x => !rest(`gap:${x.i.id}`)).sort((a, b) => b.n - a.n)[0];
      if (!from) continue; found++;
      gaps.push({ kind: 'gap', url: `gap:${from.i.id}`, topic: place, place, group, item: from.i, by: from.t.p, share: from.t.share, have: { group: best, items: have[best] } });
    }
    // Nobody has it: your friends may know. Only where you are truly planning something.
    const ask = `ask:${fold(place)}:${missing[0]}`;
    if (!found && missing.length && people.length && !rest(ask)) asks.push({ kind: 'ask', url: ask, topic: place, place, group: missing[0], have: { group: best, items: have[best] } });
  }
  for (const [place, list] of mine) if (list.length >= 2) for (const t of theirs) {
    const l = t.places.get(place) || []; const url = `pair:${t.p.id}:${fold(place)}`;
    if (l.length < 2 || rest(url) || spaces.some(w => fold(w.name || '').includes(fold(place)) && (w.memberIds || []).includes(t.p.id))) continue;
    pairs.push({ kind: 'pair', url, topic: place, place, by: t.p, mine: list, theirs: l, n: uniq([...list, ...l]).length });
  }
  pairs.sort((a, b) => goes(b.place) - goes(a.place) || b.n - a.n); const seenP = new Set(), seenF = new Set();
  const twos = pairs.filter(c => !seenP.has(c.place) && !seenF.has(c.by.id) && seenP.add(c.place) && seenF.add(c.by.id)).slice(0, 2);
  const out = []; const G = gaps.slice(0, 4); while (G.length || twos.length) { if (G.length) out.push(G.shift()); if (twos.length) out.push(twos.shift()); }
  return [...out, ...asks.slice(0, 1)].slice(0, max);
}

/** What someone saved while they are in `place` (`since`): places and photos, not news, nor something about another city. */
export function savedThere(items, { place, since }) {
  const from = Date.parse(since || ''); const city = fold(short(place)); if (!from || !city) return [];
  return (items || []).filter(i => { if (!(i.created >= from) || isDatedNews(i)) return false; const p = placeOf(i, [place]); return (!p || fold(p) === city) && (!!p || i.category === 'Luoghi' || !!groupOfPlace(i)); }).sort((a, b) => a.created - b.created);
}
