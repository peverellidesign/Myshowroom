// «Dashboard» in the profile: what you did in morethere, computed on the phone from what the app already has.
// Pure functions, no AI. Tested in tests/scenarios/stats.scenarios.test.mjs (S01–S07).

import { fold } from './text.js';
import { CITIES } from './worldCities.js';
import { sourceOf } from './interests.js';

const DAY = 864e5;
const startOfDay = t => { const d = new Date(t); d.setHours(0, 0, 0, 0); return d.getTime(); };
const startOfWeek = t => { const d = new Date(startOfDay(t)); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return d.getTime(); };
const createdOf = i => (typeof i.created === 'number' ? i.created : Date.parse(i.created_at || i.created || '') || 0);

/** Saves per week, the last `n` weeks (oldest first), with the Monday each starts on. */
export function savesByWeek(items, { now = Date.now(), n = 12 } = {}) {
  const w0 = startOfWeek(now);
  const weeks = Array.from({ length: n }, (_, k) => ({ start: new Date(w0).setDate(new Date(w0).getDate() - 7 * (n - 1 - k)), count: 0 }));
  for (const i of items || []) {
    const t = createdOf(i); if (!t) continue;
    const w = startOfWeek(t);
    const slot = weeks.find(x => x.start === w);
    if (slot) slot.count += 1;
  }
  return weeks;
}

/** Any timestamps per week, the last `n` weeks (oldest first). */
export function countByWeek(times, { now = Date.now(), n = 12 } = {}) {
  return savesByWeek((times || []).map(t => ({ created: typeof t === 'number' ? t : Date.parse(t) || 0 })), { now, n });
}

/** Running total per week: how many discoveries you had at the end of each of the last `n` weeks. */
export function growth(items, { now = Date.now(), n = 12 } = {}) {
  const weeks = savesByWeek(items, { now, n });
  const first = weeks[0]?.start ?? now;
  let total = (items || []).filter(i => { const t = createdOf(i); return t && t < first; }).length;
  return weeks.map(w => ({ ...w, count: (total += w.count) }));
}

/** Saves per weekday, Monday first. */
export function rhythm(items) {
  const days = ['Lun', 'Mar', 'Mer', 'Gio', 'Ven', 'Sab', 'Dom'].map(label => ({ label, count: 0 }));
  for (const i of items || []) { const t = createdOf(i); if (t) days[(new Date(t).getDay() + 6) % 7].count += 1; }
  return days;
}

/** The collections you fill most (top `max`), and how many discoveries are in none. */
export function topCollections(items, max = 6) {
  const m = new Map();
  for (const i of items || []) { const c = String(i.collection || '').trim(); if (c) m.set(c, (m.get(c) || 0) + 1); }
  return [...m].map(([label, count]) => ({ label, count })).sort((a, b) => b.count - a.count || a.label.localeCompare(b.label, 'it')).slice(0, max);
}

/** What you save: links, photos, ideas (notes without a link or photo). */
export function kinds(items) {
  let link = 0, photo = 0, idea = 0;
  for (const i of items || []) { if (i.url) link += 1; else if (i.image_path) photo += 1; else idea += 1; }
  return [{ label: 'Link', count: link }, { label: 'Foto', count: photo }, { label: 'Idee', count: idea }];
}

/**
 * The friends you exchange most with: messages both ways and discoveries sent or received, top `max`.
 * friends: [{ id, name }]; messages: [{ sender_id, recipient_id }]; thoughts: { sent: [{ to_id|recipient_id }], received: [{ from_id|sender_id }] }.
 */
export function closest({ me, friends = [], messages = [], thoughts = { sent: [], received: [] }, max = 5 }) {
  const names = new Map(friends.map(f => [f.id, f.name]));
  const m = new Map(friends.map(f => [f.id, { messages: 0, shared: 0 }]));
  const bump = (id, k) => { const x = m.get(id); if (x) x[k] += 1; };
  for (const d of messages) bump(d.sender_id === me ? d.recipient_id : d.sender_id, 'messages');
  for (const t of thoughts.sent || []) bump(t.recipient_id || t.to_id, 'shared');
  for (const t of thoughts.received || []) bump(t.sender_id || t.from_id, 'shared');
  return [...m].map(([id, x]) => ({ id, label: names.get(id) || '', count: x.messages + x.shared, ...x }))
    .filter(x => x.count > 0 && x.label).sort((a, b) => b.count - a.count || a.label.localeCompare(b.label, 'it')).slice(0, max);
}

// Cities as whole words of a title or a collection name («Weekend a Lisbona», «Giappone 2027» is not a city).
const CITY_RE = CITIES.map(([name]) => [name, new RegExp(`(^|[^a-z])${fold(name).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}([^a-z]|$)`)]);
/** The places you save most about (cities named in titles and collections), top `max`; where you are or are going first. */
export function destinations(items, { going = null, max = 6 } = {}) {
  const m = new Map();
  for (const i of items || []) {
    const text = fold(`${i.title || ''} ${i.collection || ''}`);
    const hit = CITY_RE.find(([, re]) => re.test(text));
    if (hit) m.set(hit[0], (m.get(hit[0]) || 0) + 1);
  }
  const list = [...m].map(([label, count]) => ({ label, count })).sort((a, b) => b.count - a.count || a.label.localeCompare(b.label, 'it'));
  const where = going?.place ? String(going.place).split(',')[0].trim() : '';
  if (where) {
    const k = list.findIndex(x => fold(x.label) === fold(where));
    const row = k >= 0 ? list.splice(k, 1)[0] : { label: where, count: 0 };
    list.unshift({ ...row, now: going.mode === 'here' ? 'Sei qui' : 'Ci vai' });
  }
  return list.slice(0, max);
}

/** Money in your shared spaces: per space, the total and what you paid (euro), biggest first. */
export function spending(expenses, { me, spaces = [] } = {}) {
  const names = new Map(spaces.map(s => [s.id, s.name || s.title || 'Spazio']));
  const m = new Map();
  for (const e of expenses || []) {
    const x = m.get(e.world_id) || { total: 0, mine: 0 };
    x.total += Number(e.amount_cents) || 0;
    if (e.paid_by === me) x.mine += Number(e.amount_cents) || 0;
    m.set(e.world_id, x);
  }
  return [...m].filter(([id]) => names.has(id)).map(([id, x]) => ({ id, label: names.get(id), count: Math.round(x.total) / 100, mine: Math.round(x.mine) / 100 }))
    .sort((a, b) => b.count - a.count).slice(0, 6);
}

/** The headline numbers. */
export function headline({ items = [], collections = [], friends = [], spaces = [], now = Date.now() }) {
  const month = startOfDay(now) - 29 * DAY;
  return {
    saved: items.length,
    month: items.filter(i => createdOf(i) >= month).length,
    tried: items.filter(i => i.done_at).length,
    collections: collections.length,
    friends: friends.length,
    spaces: spaces.length,
  };
}

/** «Ogni 3 giorni», «2 a settimana»: how often you save, from the last 12 weeks. */
export function paceLabel(weeks) {
  const total = weeks.reduce((s, w) => s + w.count, 0);
  if (!total) return 'Nessuna scoperta nelle ultime settimane';
  const perWeek = total / weeks.length;
  if (perWeek >= 7) return `${Math.round(perWeek / 7)} al giorno in media`;
  if (perWeek >= 1) return `${Math.round(perWeek)} a settimana in media`;
  const days = Math.round(7 / perWeek);
  return days <= 31 ? `una ogni ${days} giorni in media` : 'qualcuna ogni tanto';
}

// Sites by their usual names; any other site by its domain («giallozafferano.it» → «Giallozafferano»).
const SITE_NAMES = { 'corriere.it': 'Corriere della Sera', 'repubblica.it': 'la Repubblica', 'ilsole24ore.com': 'Il Sole 24 Ore', 'lastampa.it': 'La Stampa', 'ilpost.it': 'Il Post',
  'gazzetta.it': 'La Gazzetta dello Sport', 'ansa.it': 'ANSA', 'ilfattoquotidiano.it': 'Il Fatto Quotidiano', 'open.online': 'Open', 'wired.it': 'Wired', 'vogue.it': 'Vogue', 'medium.com': 'Medium',
  'nytimes.com': 'The New York Times', 'theguardian.com': 'The Guardian', 'bbc.com': 'BBC', 'bbc.co.uk': 'BBC', 'amazon.it': 'Amazon', 'amazon.com': 'Amazon', 'google.com': 'Google', 'maps.app.goo.gl': 'Google Maps',
  'spotify.com': 'Spotify', 'open.spotify.com': 'Spotify', 'airbnb.it': 'Airbnb', 'airbnb.com': 'Airbnb', 'booking.com': 'Booking', 'tripadvisor.it': 'Tripadvisor', 'wikipedia.org': 'Wikipedia', 'reddit.com': 'Reddit' };
export function siteOf(item) {
  const social = sourceOf(item);
  if (social) return social.label === 'Note' ? 'Idee' : social.label;
  let host = '';
  try { host = new URL(item.url).hostname.toLowerCase().replace(/^(www|m|amp|edition)\./, ''); } catch { return ''; }
  if (SITE_NAMES[host]) return SITE_NAMES[host];
  const base = host.split('.').slice(-2).join('.');
  if (SITE_NAMES[base]) return SITE_NAMES[base];
  if (/(^|\.)wikipedia\.org$/.test(host)) return 'Wikipedia';
  const name = (host.split('.').length > 2 && /^(co|com|org|gov|ac)$/.test(host.split('.').at(-2)) ? host.split('.').at(-3) : host.split('.').at(-2)) || host;
  return name.charAt(0).toUpperCase() + name.slice(1);
}

/** Where your discoveries come from: the sites, social networks, your photos and ideas, top `max` and the rest as «Altri». */
export function topSources(items, max = 6) {
  const m = new Map();
  for (const i of items || []) { const s = siteOf(i); if (s) m.set(s, (m.get(s) || 0) + 1); }
  const all = [...m].map(([label, count]) => ({ label, count })).sort((a, b) => b.count - a.count || a.label.localeCompare(b.label, 'it'));
  if (all.length <= max) return all;
  const rest = all.slice(max - 1).reduce((s, x) => s + x.count, 0);
  return [...all.slice(0, max - 1), { label: `Altri ${all.length - max + 1} siti`, count: rest, other: true, rest: all.slice(max - 1) }];
}
