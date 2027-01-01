// The map as your circle's memory: for every city, what you saved, what your friends share with you, what you said and
// photographed together in the chats, and who is there or on the way. Fixed rules, no AI, no place taken from the
// internet: worked out on the phone from what is already yours to see.
import { fold } from './text.js';
import { placeOf, groupOfPlace, GROUPS } from './crossings.js';
import { canonicalUrl, isDatedNews } from './foryou.js';
import { splitTown } from './towns.js';

const short = place => String(place || '').split(',')[0].trim();
const idOf = i => (i.url ? canonicalUrl(i.url) : fold(i.title || ''));
/** The city a discovery belongs to, or '': a place, or something kept in the collection of a city. News on a town is no place. */
export function cityOfItem(i, known = []) {
  if (i.town) return splitTown(i.town).name; // said on the map
  const city = placeOf(i, known); if (!city) return '';
  return placeOf({ title: i.collection }, known) || i.category === 'Luoghi' || groupOfPlace(i) ? (isDatedNews(i) && !groupOfPlace(i) ? '' : city) : '';
}

/**
 * @param items yours; memories from chatMemory.js; friends [{ p, items, share }]; where [{ p, place, mode, starts_on, me }]
 * `picks`: { town name: its province }, which one you mean when more towns share a name.
 * @returns cities, first where someone is or is going (you before the others), then the last touched:
 *   { city, area, key, spots: [{ id, item?, mem?, by: [people], mine, done, tried: [people], said: [{ p?, text }], group, at }], media: [memories with a photo], trips, people, n, last }
 */
export function buildAtlas({ items = [], memories = [], friends = [], where = [], known = [], picks = {} } = {}) {
  const m = new Map();
  // Two towns with the same name stay two: the one you mean when you say only the name comes first, the others carry their province.
  const areas = new Map(); const tell = (name, area, n = 1) => { const k = fold(name); if (!areas.has(k)) areas.set(k, new Map()); const a = areas.get(k); a.set(fold(area), { area, n: (a.get(fold(area))?.n || 0) + n }); };
  for (const i of [...items, ...friends.flatMap(f => f.items || [])]) if (i?.town) { const t = splitTown(i.town); if (t.area) tell(t.name, t.area); }
  for (const [k, area] of Object.entries(picks)) if (area) tell(k, area, 1e6);
  const main = k => [...(areas.get(k)?.values() || [])].sort((a, b) => b.n - a.n || a.area.localeCompare(b.area))[0]?.area || '';
  const at = (city, area = '') => { const c = short(city); const k = fold(c); const first = main(k); const a = area || first; const key = fold(a) === fold(first) ? k : `${k}|${fold(a)}`; if (!m.has(key)) m.set(key, { city: c, area: a, key, spots: [], media: [], trips: [], people: [], last: 0 }); return m.get(key); };
  const areaOfItem = i => (i.town ? splitTown(i.town).area : '');
  const add = (city, s) => { // the same place, saved by more people, is one line with all of them on it
    const e = at(city, s.item ? areaOfItem(s.item) : ''); e.last = Math.max(e.last, s.at || 0);
    const same = e.spots.find(x => x.ids.includes(s.id) || x.ids.includes(fold(s.title))); const ids = [s.id, fold(s.title)];
    if (!same) { e.spots.push({ ...s, said: s.said || [], ids }); return; }
    same.ids.push(...ids); s.by.forEach(p => { if (!same.by.some(q => q.id === p.id)) same.by.push(p); });
    s.tried.forEach(p => { if (!same.tried.some(q => q.id === p.id)) same.tried.push(p); }); same.said.push(...(s.said || []));
    if (!same.item && s.item) Object.assign(same, { item: s.item, share: s.share, owner: s.owner });
  };
  for (const i of items) { const c = i?.title && cityOfItem(i, known); if (c) add(c, { id: idOf(i), title: i.title, item: i, mine: true, done: !!i.done_at, by: [], tried: [], said: i.done_at && i.done_note ? [{ text: i.done_note }] : [], group: groupOfPlace(i), at: i.created || 0 }); }
  for (const f of friends) for (const i of f.items || []) { const c = i?.title && cityOfItem(i, known); if (c) add(c, { id: idOf(i), title: i.title, item: i, mine: false, owner: f.p, share: f.share || null, by: [f.p], tried: i.done_at ? [f.p] : [], said: i.done_at && i.done_note ? [{ p: f.p, text: i.done_note }] : [], group: groupOfPlace(i), at: i.created || 0 }); }
  for (const x of memories) {
    const e = at(x.city); e.last = Math.max(e.last, x.at || 0);
    if (x.kind === 'spot') add(x.city, { id: `mem:${x.key}`, title: x.title, mem: x, mine: false, by: [], tried: [], group: groupOfPlace({ title: x.title }), at: x.at });
    else if (x.kind === 'trip') e.trips.push(x); else e.media.push(x);
  }
  for (const w of where) if (w?.place) at(w.place).people.push(w);
  const out = [...m.values()].map(e => ({ ...e, n: e.spots.length + e.media.length + e.trips.length,
    // What more people chose, and tried, comes first; then the newest.
    spots: e.spots.map(({ ids, ...s }) => ({ ...s, weight: s.by.length + (s.mine ? 1 : 0) + s.tried.length + (s.done ? 1 : 0) })).sort((a, b) => b.weight - a.weight || b.at - a.at) }));
  const rank = e => (e.people.some(p => p.me) ? 2 : e.people.length ? 1 : 0);
  return out.sort((a, b) => rank(b) - rank(a) || b.last - a.last || a.city.localeCompare(b.city));
}

/** What a line says of a place: first the words of who tried it, then who tried it, then who kept it. */
export function spotLine(s, first = p => p.first_name || '', list = l => l.join(' e ')) {
  const words = [...s.said].sort((a, b) => !!b.p - !!a.p)[0]; if (words) return `${words.p ? first(words.p) : 'Tu'}: «${words.text}»`;
  const tried = [s.done && 'te', ...s.tried.map(first)].filter(Boolean); const kept = [s.mine && 'te', ...s.by.map(first)].filter(Boolean);
  if (tried.length === 1 && s.done && kept.length < 2) return 'Provato';
  if (tried.length) return `Provato da ${list(tried)}${kept.length > tried.length ? `, salvato da ${list(kept)}` : ''}`;
  return kept.length > 1 || (kept.length && !s.mine) ? `Salvato da ${list(kept)}` : '';
}
const names = (l, first) => (l.length === 1 ? first(l[0]) : l.length === 2 ? `${first(l[0])} e ${first(l[1])}` : `${first(l[0])} e altri ${l.length - 1}`);
/** Where it comes from, in words: «3 tue scoperte · 2 di Marco». Nobody should wonder why a city is on their map. */
export function originLine(e, first = p => p.first_name || '') {
  const mine = e.spots.filter(s => s.mine).length; const theirs = e.spots.filter(s => !s.mine && s.by.length); const chat = e.n - mine - theirs.length;
  const who = []; theirs.forEach(s => s.by.forEach(p => { if (!who.some(q => q.id === p.id)) who.push(p); }));
  return [mine && (mine === 1 ? '1 tua scoperta' : `${mine} tue scoperte`), theirs.length && `${theirs.length} di ${names(who, first)}`, chat && `${chat} ${chat === 1 ? 'ricordo' : 'ricordi'} dalle chat`].filter(Boolean).slice(0, 2).join(' · ');
}
/** Its name on its own city's page: «Bar A Tabacaria, Lisbona» is «Bar A Tabacaria» there. */
export function shortTitle(title, city) {
  const t = String(title || '').trim(); const m = t.match(/^(.{3,}?)(?:\s*[,·–—-]\s*|\s+(?:a|ad|in)\s+)([^,·–—]+)$/iu);
  return m && fold(m[2]) === fold(short(city)) ? m[1].trim() : t;
}
/** The parts of a city's page: where to eat, what to see, where to sleep, the rest. Empty parts are left out. */
export const sectionsOf = e => [['eat', 'Dove mangiare'], ['see', 'Cosa vedere'], ['sleep', 'Dove dormire'], ['', 'Altre scoperte']].map(([group, title]) => ({ group, title, spots: e.spots.filter(s => s.group === group) })).filter(s => s.spots.length);
/** What is still missing for somewhere you are truly planning: you are there or going, or kept three places or more. */
export function missingOf(e) {
  if (!e.people.some(p => p.me) && e.spots.filter(s => s.mine).length < 3) return '';
  const g = ['sleep', 'eat', 'see'].find(k => !e.spots.some(s => s.group === k)); return g ? GROUPS[g] : '';
}
/** Who to plan it with: friends there or going, then the one who knows the place best. */
export function companyOf(e) {
  const out = e.people.filter(p => !p.me).map(p => p.p); const count = new Map();
  e.spots.forEach(s => s.by.forEach(p => count.set(p.id, { p, n: (count.get(p.id)?.n || 0) + 1 })));
  const best = [...count.values()].sort((a, b) => b.n - a.n)[0]; if (best && best.n >= 2 && !out.some(p => p.id === best.p.id)) out.push(best.p);
  return out.slice(0, 5);
}

/**
 * Where a new shared space can start from: a trip, a city or a collection you are already filling, a birthday near.
 * Never one you already have a space for. At most `max`.
 */
export function spaceIdeas({ atlas = [], collections = [], birthdays = [], spaces = [], max = 3 } = {}) {
  const have = spaces.map(s => fold(s.name || '')); const free = name => !have.some(h => h.includes(fold(name)));
  const trips = [], cities = [], rows = [];
  for (const e of atlas) {
    const mine = e.spots.filter(s => s.mine && s.item).map(s => s.item); if (!free(e.city)) continue;
    const idea = { key: `c:${e.key}`, name: e.city, city: e.city, ids: mine.map(i => i.id), people: companyOf(e), entry: e };
    if (e.people.length) trips.push(idea); else if (mine.length >= 2) cities.push(idea);
  }
  const taken = new Set([...trips, ...cities].map(i => fold(i.name)));
  for (const c of collections) if (c.items.length >= 3 && !/^(idee|viaggi|posti|luoghi|posti da provare)$/i.test(c.name.trim()) && free(c.name) && !taken.has(fold(c.name)) && !placeOf({ title: c.name })) rows.push({ key: `r:${c.id}`, name: c.name, ids: c.items.map(i => i.id), people: [], collection: true });
  cities.sort((a, b) => b.ids.length - a.ids.length); rows.sort((a, b) => b.ids.length - a.ids.length);
  const bdays = birthdays.filter(b => b.n <= 30 && free(`Regalo per ${b.first}`)).map(b => ({ key: `b:${b.id}`, name: `Regalo per ${b.first}`, ids: [], people: [], bday: b }));
  // One of each kind first, then whatever is left.
  const out = []; const lanes = [trips, cities, rows, bdays]; while (out.length < max && lanes.some(l => l.length)) for (const l of lanes) if (l.length && out.length < max) out.push(l.shift());
  return out;
}

/** A city nobody has kept anything about yet: its page opens all the same. */
export const blankCity = (city, area = '') => ({ city: short(city), area, key: fold(short(city)), spots: [], media: [], trips: [], people: [], last: 0, n: 0 });

/**
 * You and a friend in the same town: said on that friend's card, in place of where they are. '' when your ways do not
 * cross. Only what both of you have told your friends: the town, and the day you leave.
 */
export function crossingLine(me, w, { day = d => d, now = Date.now() } = {}) {
  if (!me?.place || !w?.place || fold(short(me.place)) !== fold(short(w.place))) return '';
  const start = x => (x.mode === 'here' ? now : x.starts_on ? Math.max(now, Date.parse(`${x.starts_on}T00:00:00`)) : null);
  if (me.mode === 'here' && w.mode === 'here') return 'È dove sei tu, adesso';
  if (me.mode === 'here') return w.starts_on && start(w) > now ? `Arriva dove sei tu il ${day(w.starts_on)}` : 'Sta arrivando dove sei tu';
  if (w.mode === 'here') return 'È già dove stai andando tu';
  const a = start(me), b = start(w); if (a != null && b != null && Math.abs(a - b) <= 3 * 864e5) return 'Negli stessi giorni, nello stesso posto';
  return `Va dove vai tu${w.starts_on && b > now ? `, dal ${day(w.starts_on)}` : ''}`;
}

/**
 * What friends have added in a town since you last looked at it: { n, who: [people] }, or null. `seen`: { base, [town key]: time }.
 * Three weeks at most: after that it is no longer news.
 */
export function freshIn(e, seen = {}, now = Date.now()) {
  const from = Math.max(seen.base || now, seen[e.key] || 0, now - 21 * 864e5); const l = e.spots.filter(s => !s.mine && s.by.length && s.at > from); if (!l.length) return null;
  const who = []; l.forEach(s => s.by.forEach(p => { if (!who.some(q => q.id === p.id)) who.push(p); })); return { n: l.length, who };
}

/**
 * What the map suggests under the globe: crossings between what you kept, what your friends kept and what you said in
 * your chats, each with its reason in words and one thing to do. At most `max`, the closest to becoming real first.
 * A city where a friend is right now already has its own card.
 */
export function nextMoves(atlas, { spaces = [], first = p => p.first_name || '', now = Date.now(), max = 3, seen = null } = {}) {
  const has = city => spaces.some(s => fold(s.name || '').includes(fold(city))); const out = [];
  for (const e of atlas) {
    if (e.people.some(p => !p.me)) continue;
    const me = e.people.find(p => p.me); const fresh = seen && freshIn(e, seen, now); const mine = e.spots.filter(s => s.mine); const theirs = e.spots.filter(s => !s.mine && s.by.length); const space = has(e.city);
    const both = mine.filter(s => s.by.length).sort((a, b) => b.by.length - a.by.length)[0];
    const talk = e.trips.filter(t => t.withP && now - t.at < 45 * 864e5).sort((a, b) => b.at - a.at)[0];
    const whose = () => { const m = new Map(); theirs.forEach(s => s.by.forEach(p => m.set(p.id, { p, n: (m.get(p.id)?.n || 0) + 1 }))); return [...m.values()].sort((a, b) => b.n - a.n)[0]; };
    const base = { key: e.key, city: e.city, entry: e };
    if (me) { const w = whose(); out.push({ ...base, kind: 'me', pri: 100, act: 'see', line: w ? `${first(w.p)} ha ${w.n === 1 ? 'un posto' : `${w.n} posti`} per te` : mine.length ? (mine.length === 1 ? 'Un posto ti aspetta' : `${mine.length} posti ti aspettano`) : 'Chiedi ai tuoi amici dove andare' }); }
    else if (fresh) out.push({ ...base, kind: 'new', pri: 90 + Math.min(fresh.n, 9), act: 'see', p: fresh.who[0], line: `${fresh.n === 1 ? 'Un posto nuovo' : `${fresh.n} posti nuovi`} di ${names(fresh.who, first)}` });
    else if (both && !space) out.push({ ...base, kind: 'both', pri: 80 + both.by.length, act: 'go', to: both.by.map(p => p.id), p: both.by[0], line: `«${shortTitle(both.title, e.city)}» piace a te e a ${first(both.by[0])}` });
    else if (talk && !space) out.push({ ...base, kind: 'talk', pri: 70, act: 'go', to: [talk.withP.id], p: talk.withP, line: `Ne avete parlato tu e ${first(talk.withP)}` });
    else if (mine.length >= 3 && !mine.every(s => s.done)) out.push({ ...base, kind: 'mine', pri: 30 + Math.min(mine.length, 15), act: space ? 'see' : 'go', to: companyOf(e).map(p => p.id), line: `${mine.length} posti che vuoi provare` });
    else if (theirs.length >= 3) { const w = whose(); out.push({ ...base, kind: 'theirs', pri: 25 + Math.min(w.n, 15), act: 'see', p: w.p, line: `${first(w.p)} ha ${w.n} posti da farti vedere` }); }
  }
  return out.sort((a, b) => b.pri - a.pri || b.entry.last - a.entry.last || a.city.localeCompare(b.city)).slice(0, max);
}
