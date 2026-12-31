// The list under the map: what you and your friends have in the piece of world you are looking at, whatever town it is
// in. Worked out on the phone: nobody is told where you are looking.
import { kmBetween } from './towns.js';

/**
 * @param atlas cities from atlas.js; `towns`: Set of the cities in sight; `spots`: Set of the places in sight;
 *   `placed(id)`: does this place have a point of its own? Without one, it counts where its town is.
 * @returns { n, mine, chat, by: [{ p, n }], list: [{ q, e }], towns: [{ e, n }] }
 */
export function zoneOf(atlas, { towns = new Set(), spots = new Set(), placed = () => false } = {}) {
  const list = [], rows = []; let mine = 0, chat = 0; const by = new Map();
  for (const e of atlas) {
    const here = e.spots.filter(q => (placed(q) ? spots.has(q.id) : towns.has(e.key)));
    const extra = towns.has(e.key) ? e.media.length + e.trips.length : 0; if (!here.length && !extra) continue;
    rows.push({ e, n: here.length }); here.forEach(q => { list.push({ q, e }); if (q.mine) mine += 1; else if (q.by.length) q.by.slice(0, 1).forEach(p => by.set(p.id, { p, n: (by.get(p.id)?.n || 0) + 1 })); else chat += 1; });
  }
  list.sort((a, b) => b.q.weight - a.q.weight || b.q.at - a.q.at);
  return { n: list.length, mine, chat, by: [...by.values()].sort((a, b) => b.n - a.n), list, towns: rows.sort((a, b) => b.n - a.n || b.e.last - a.e.last) };
}
/** «4 tuoi, 3 di Marco e 1 dalle chat». */
export function zoneLine(z, first = p => p.first_name || '') {
  const two = z.by.length > 2 ? z.by.slice(0, 1) : z.by; const rest = z.by.slice(two.length).reduce((n, x) => n + x.n, 0);
  const l = [z.mine && (z.mine === 1 ? '1 tuo' : `${z.mine} tuoi`), ...two.map(x => `${x.n} di ${first(x.p)}`), rest && `${rest} di altri amici`, z.chat && `${z.chat} ${z.chat === 1 ? 'dalla chat' : 'dalle chat'}`].filter(Boolean);
  return l.length < 2 ? l.join('') : `${l.slice(0, -1).join(', ')} e ${l.at(-1)}`;
}
/** The closest thing you have to an empty place: { e, km } or null. */
export function nearestTo(at, atlas, pointOf, max = Infinity) {
  let best = null; for (const e of atlas) { if (!e.spots.length) continue; const p = pointOf(e); if (!p) continue; const km = kmBetween(at, p); if (km <= max && (!best || km < best.km)) best = { e, km }; } return best;
}
/** Around a town where nobody has anything yet: the places within `max` km, the closest first. */
export function around(at, atlas, { townAt, spotAt = () => null, not = '', max = 30, limit = 8 } = {}) {
  const out = []; for (const e of atlas) { if (e.key === not) continue; const c = townAt(e); for (const q of e.spots) { const p = spotAt(q) || c; const km = p ? kmBetween(at, p) : Infinity; if (km <= max) out.push({ q, e, km }); } }
  return out.sort((a, b) => a.km - b.km || b.q.weight - a.q.weight).slice(0, limit);
}
