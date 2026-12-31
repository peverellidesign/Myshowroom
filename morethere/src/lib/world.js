// The whole world, by name and by country. Everything here is on the phone: no place is asked to anyone.
import { geoContains, geoDistance } from 'd3-geo';
import { CITIES, TOWNS } from './worldCities.js';
import { fold } from './text.js';

/** Cities of the world by name: those that begin like that first, then those that contain it. */
export function citiesLike(text, { not = [], max = 6 } = {}) {
  const q = fold(String(text || '').trim()); if (q.length < 2) return [];
  const skip = new Set(not.map(fold)); const all = [...new Set([...CITIES, ...TOWNS].map(c => c[0]))].filter(n => !skip.has(fold(n)));
  const first = all.filter(n => fold(n).startsWith(q) || fold(n).split(/[\s'’-]+/).some(w => w.startsWith(q)));
  return first.sort((a, b) => fold(b).startsWith(q) - fold(a).startsWith(q)).slice(0, max);
}
/** Which country a point is in; a city on the coast belongs to the nearest one within about 150 km. '' = open sea. */
export function countryOf([lng, lat], countries) {
  const ll = [lng, lat]; const near = countries.filter(([, c, r]) => geoDistance(c, ll) < r + .03);
  const inside = near.find(([, , , coordinates]) => geoContains({ type: 'MultiPolygon', coordinates }, ll)); if (inside) return inside[0];
  let best = '', d = .0236; for (const [name, , , polys] of near) for (const p of polys) for (const q of p[0]) { const k = geoDistance(q, ll); if (k < d) { d = k; best = name; } }
  return best;
}
