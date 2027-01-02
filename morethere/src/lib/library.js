// Your discoveries: search as you type, order, selection, and the notifications dot. Pure functions, no AI.
// Tested in tests/scenarios/library.scenarios.test.mjs (A01–A07).

import { fold } from './text.js';

const flat = s => fold(String(s || '')).replace(/[-_/+.]+/g, ' ');

/**
 * What a discovery can be found by: title, note, link (decoded), collection, kind, source and date.
 * `extra(i)` adds what only the app knows (the formatted date, the source label). Folded once per item.
 */
export function haystackOf(i, extra = () => '') {
  let u = i.url || ''; try { u = decodeURIComponent(u); } catch { /* keep */ }
  return flat([i.title, i.note, u, i.collection, i.category, extra(i)].filter(Boolean).join(' '));
}

/**
 * An index that keeps each item's folded text while the item object is the same: typing a letter
 * re-reads nothing. Bounded: it only ever holds the items it was last given.
 */
export function makeSearchIndex(extra) {
  let cache = new WeakMap();
  return {
    textOf(i) { let t = cache.get(i); if (t === undefined) { t = haystackOf(i, extra); cache.set(i, t); } return t; },
    reset() { cache = new WeakMap(); },
  };
}

/** Every word of the query must appear (accents, decomposed letters and case ignored). Order kept, each item once. */
export function searchItems(items, query, index = makeSearchIndex()) {
  const words = flat(query).split(/\s+/).filter(Boolean);
  const seen = new Set();
  return (items || []).filter(i => {
    if (!i || seen.has(i.id)) return false;
    if (words.length && !words.every(w => index.textOf(i).includes(w))) return false;
    seen.add(i.id); return true;
  });
}

/** Collections whose name holds every word of the query («pod» → «Podcast»), in their own order. */
export function collectionHits(names, query) {
  const words = flat(query).split(/\s+/).filter(Boolean);
  if (!words.length) return [];
  return [...new Set(names || [])].filter(n => { const t = flat(n); return words.every(w => t.includes(w)); });
}

const byId = (a, b) => String(a.id).localeCompare(String(b.id));
const coll = new Intl.Collator('it', { sensitivity: 'base', numeric: true });
/**
 * The order inside a row: 'mine' (your drag order, then newest), 'new', 'old', 'az'. Never changes the input;
 * equal keys are broken by id, so the same list always comes out the same way.
 */
export function orderItems(list, order = 'mine') {
  const pos = i => (Number.isFinite(i.position) ? i.position : -i.created);
  const cmp = order === 'new' ? (a, b) => b.created - a.created
    : order === 'old' ? (a, b) => a.created - b.created
      : order === 'az' ? (a, b) => coll.compare(String(a.title || ''), String(b.title || ''))
        : (a, b) => pos(a) - pos(b);
  return [...(list || [])].sort((a, b) => cmp(a, b) || byId(a, b));
}

/** Picked discoveries in the order you picked them (for combining or sharing several at once). */
export function inPickOrder(items, picked) {
  const at = new Map((items || []).map(i => [i.id, i]));
  return [...new Set(picked || [])].map(id => at.get(id)).filter(Boolean);
}

// ---- Notifications ---------------------------------------------------------------------------
/** When you last looked, per account. Only moves forward: an old answer from the server can't move it back. */
export const seenKey = me => `mt-notif-seen:${me || 'anon'}`;
export const markSeen = (prev, latest) => Math.max(Number(prev) || 0, Number(latest) || 0);
/** The newest time «seen up to» can move to: upcoming events (soon) are dated «now» and do not count. */
export const latestSeenable = notifs => Math.max(0, ...(notifs || []).filter(n => n && !n.soon).map(n => Date.parse(n.at) || 0));
/**
 * How many notifications are new: arrived after you last looked. Upcoming events (soon) light it once a day
 * when one is today or tomorrow. Each notification counts once, by its key.
 */
export function newCount(notifs, seen, { now = Date.now() } = {}) {
  const keys = new Set(); let n = 0;
  for (const x of notifs || []) { if (!x || keys.has(x.key)) continue; keys.add(x.key); if (!x.soon && Date.parse(x.at) > seen) n++; }
  const d = new Date(now); d.setHours(0, 0, 0, 0); const dayStart = +d; // the phone's own day
  if ((notifs || []).some(x => x?.soon && x.n <= 1) && seen < dayStart) n++;
  return n;
}

// ---- Per-account storage ---------------------------------------------------------------------
/** A key that belongs to one account. */
export const scopedKey = (k, me) => `${k}:${me || 'anon'}`;
/** With the account gone, what this phone kept for it goes too. The list first: removing one may reorder the others. */
export function forgetAccount(storage, me) { if (!me) return; Array.from({ length: storage.length }, (_, k) => storage.key(k)).filter(key => key?.includes(me)).forEach(key => storage.removeItem(key)); }
/**
 * Reads an account's value; a value saved before under the shared key moves to the first signed-in account
 * that reads it (and is removed from the shared key, so a second account never sees it).
 */
export function readScoped(storage, k, me, fallback = null) {
  try {
    const own = storage.getItem(scopedKey(k, me)); if (own != null) return own;
    const legacy = storage.getItem(k);
    if (legacy != null && me) { storage.setItem(scopedKey(k, me), legacy); storage.removeItem(k); return legacy; }
  } catch { /* private mode */ }
  return fallback;
}
