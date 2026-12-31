// Any town of the world, down to the smallest. Which one a name means, and which one you touched. Fixed rules, no AI.
// Used by the phone and by our server; only the name of a town is ever looked up, never where you are.
import { CITIES, TOWNS } from './worldCities.js';
import { fold } from './text.js';

export const TOWN_LL = new Map([...CITIES, ...TOWNS].map(([name, lat, lng]) => [fold(name), { name, lat, lng }]));
const RANK = { city: 0, town: 1, village: 2, municipality: 2, island: 2, hamlet: 3, isolated_dwelling: 3 };
const R = 6371; const rad = d => (d * Math.PI) / 180;
/** Kilometres between two points. */
export const kmBetween = (a, b) => { const h = Math.sin(rad(b.lat - a.lat) / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(rad(b.lng - a.lng) / 2) ** 2; return 2 * R * Math.asin(Math.min(1, Math.sqrt(h))); };
/** «Varenna, Lecco» is Varenna, in the province of Lecco. */
export const splitTown = t => { const [name, ...rest] = String(t || '').split(','); return { name: name.trim(), area: rest.join(',').trim() }; };
export const joinTown = (name, area) => [name, area].filter(Boolean).join(', ').slice(0, 120);
const COUNTRY = (() => { try { const d = new Intl.DisplayNames(['it'], { type: 'region' }); return cc => { try { return d.of(cc.toUpperCase()) || ''; } catch { return ''; } }; } catch { return () => ''; } })();
/** The province for Italy («Lecco»), the region and the country elsewhere («Corsica, Francia»). */
export function areaOf({ county = '', state = '', cc = '', name = '' } = {}) {
  const clean = String(county || '').replace(/^(provincia|citta metropolitana|città metropolitana|libero consorzio comunale)\s+(di|della|del|dell['’])\s*/i, '').trim();
  if (cc.toLowerCase() === 'it') return clean || String(state).split('/')[0].trim();
  const region = String(state || clean).split('/')[0].trim(); return [fold(region) === fold(name) ? '' : region, COUNTRY(cc)].filter(Boolean).join(', ');
}
const town = (name, kind, lat, lng, a) => (name && kind in RANK && Number.isFinite(lat) && Number.isFinite(lng) ? { name: String(name).trim().slice(0, 80), area: areaOf({ ...a, name }).slice(0, 80), cc: String(a.cc || '').toLowerCase(), kind, lat: +lat.toFixed(4), lng: +lng.toFixed(4) } : null);
/** What the two public searches answer, in one shape: { name, area, cc, kind, lat, lng }. */
export const townsFromPhoton = geo => (geo?.features || []).map(f => { const p = f.properties || {}, [lng, lat] = f.geometry?.coordinates || []; return town(p.name, p.osm_value, Number(lat), Number(lng), { county: p.county, state: p.state, cc: p.countrycode }); }).filter(Boolean);
export const townsFromNominatim = list => (list || []).map(h => { const a = h.address || {}; return town(h.name, h.addresstype, Number(h.lat), Number(h.lon), { county: a.county, state: a.state || a.region, cc: a.country_code }); }).filter(Boolean);

/**
 * Which town a name means: { state: 'sure', town }, { state: 'doubt', options } when more towns share it (you are asked
 * once), { state: 'none' }. `area`: what is already known of it; `near`: towns of yours, the closest one comes first.
 */
export function judgeTown(name, list, { area = '', near = [], max = 5 } = {}) {
  const q = fold(name); const far = t => (near.length ? Math.min(...near.map(n => kmBetween(n, t))) : 0);
  let l = (list || []).filter(t => fold(t.name) === q || fold(t.name).startsWith(q + ' '));
  if (area) { const same = l.filter(t => fold(t.area) === fold(area)); if (same.length) return { state: 'sure', town: same.sort((a, b) => RANK[a.kind] - RANK[b.kind])[0] }; }
  // The same town told twice (the village and its municipality) is one.
  const out = []; for (const t of l.sort((a, b) => (fold(b.name) === q) - (fold(a.name) === q) || RANK[a.kind] - RANK[b.kind])) if (!out.some(o => kmBetween(o, t) < 6)) out.push(t);
  l = out; if (l.some(t => RANK[t.kind] < 3)) l = l.filter(t => RANK[t.kind] < 3);
  // Named in Italian by who lives here: a village on the other side of the ocean is touched on the map, not asked about.
  if (l.some(t => t.cc === 'it')) l = l.filter(t => t.cc === 'it' || wellKnown(t.name, t));
  if (!l.length) return { state: 'none' }; if (l.length === 1) return { state: 'sure', town: l[0] };
  const top = Math.min(...l.map(t => RANK[t.kind])); const first = l.filter(t => RANK[t.kind] === top);
  if (top < 2 && first.length === 1 && fold(first[0].name) === q) return { state: 'sure', town: first[0] };
  return { state: 'doubt', options: l.sort((a, b) => (far(a) < 60 || far(b) < 60 ? far(a) - far(b) : 0) || (b.cc === 'it') - (a.cc === 'it') || RANK[a.kind] - RANK[b.kind] || far(a) - far(b)).slice(0, max) };
}
/** The well-known town you touched, when that is the one: «Lisbona» needs no province. */
export const wellKnown = (name, at) => { const k = TOWN_LL.get(fold(name)); return k && (!at || kmBetween(k, at) < 30) ? k : null; };
