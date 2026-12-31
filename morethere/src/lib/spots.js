// Where a place is, to the street. Used by the phone (what may be asked, distances, pins) and by our server (is this
// answer really that place?). Fixed rules, no AI. Only the public name of a place and its city are ever looked up.
import { fold } from './text.js';
import { groupOfPlace } from './crossings.js';
import { shortTitle } from './atlas.js';

const R = 6371008.8; const rad = d => (d * Math.PI) / 180;
/** Metres between two points, as the crow flies. */
export function metresBetween(a, b) {
  const h = Math.sin(rad(b.lat - a.lat) / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(rad(b.lng - a.lng) / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
}
/** «80 m», «350 m», «1,2 km», «14 km». With only a rough position, «circa 1 km» and never metres. */
export function distanceLabel(m, rough = false) {
  if (rough) return `circa ${Math.max(1, Math.round(m / 1000))} km`;
  if (m < 995) return `${Math.max(10, Math.round(m / 10) * 10)} m`;
  return m < 9950 ? `${(m / 1000).toFixed(1).replace('.', ',').replace(',0', '')} km` : `${Math.round(m / 1000)} km`;
}
const point = (lat, lng) => { const p = { lat: Number(lat), lng: Number(lng) }; return Number.isFinite(p.lat) && Number.isFinite(p.lng) && Math.abs(p.lat) <= 90 && Math.abs(p.lng) <= 180 && (p.lat || p.lng) ? p : null; };
/** A link to Google Maps, Apple Maps or OpenStreetMap often says where it is: read on the phone, nothing is asked. */
export function pointInUrl(url) {
  let u; try { u = new URL(url); } catch { return null; }
  const h = u.hostname.replace(/^www\./, ''); if (!/(^|\.)google\.[a-z.]+$|^maps\.apple\.com$|(^|\.)openstreetmap\.org$/.test(h)) return null;
  let s = u.pathname + u.search + u.hash; try { s = decodeURIComponent(s); } catch { /* a broken link: as it is written */ } const N = '(-?\\d{1,3}\\.\\d+)';
  const m = s.match(new RegExp(`!3d${N}!4d${N}`)) || (/\/place\//.test(s) && s.match(new RegExp(`@${N},${N}`))) || s.match(new RegExp(`[?&](?:q|query|ll|sll|coordinate|daddr|destination)=${N},\\s*${N}(?:&|$)`)) || s.match(new RegExp(`[?&]mlat=${N}&mlon=${N}`));
  return m ? point(m[1], m[2]) : null;
}

// Words that say what a place is, not which one.
const TYPE = new Set('ristorante ristoranti restaurant restaurante trattoria osteria pizzeria bar caffe cafe pasticceria gelateria enoteca bistrot bistro taverna taberna cervejaria pub hotel albergo ostello hostel locanda agriturismo museo museum museu musee tempio temple chiesa church igreja galleria gallery mercato market parco park spiaggia piazza villa palazzo castello torre teatro cinema libreria'.split(' '));
const SMALL = new Set('il lo la i gli le l un uno una di del dello della dei degli delle d da dal dalla a al alla e ed in the of and do dos das de o os as el los las y et du des le les no na s st san santa'.split(' '));
const wordsOf = t => fold(t).replace(/[^\p{L}\p{N}]+/gu, ' ').trim().split(' ').filter(Boolean);
const coreOf = t => { const w = wordsOf(t).filter(x => !SMALL.has(x)); const c = w.filter(x => !TYPE.has(x)); return { core: c.length ? c : w, bare: !c.length }; };
const near = (a, b) => a === b || (a.length > 4 && b.length > 4 && (a.startsWith(b.slice(0, -1)) || b.startsWith(a.slice(0, -1))));

/**
 * The name that may be asked, or '': it has to read like the name of a place («Trattoria Masuelli»), not like a title
 * («I 10 ristoranti migliori»), a sentence, a date, a phone number or an address of yours.
 */
export function publicName(item, city) {
  if (!item?.title || !city || (item.category !== 'Luoghi' && !groupOfPlace(item))) return '';
  let t = shortTitle(String(item.title).replace(/\s+/g, ' ').trim(), city);
  t = t.split(/\s[|•–—]\s|\s-\s|:\s/)[0].replace(/\s*\([^)]*\)\s*/g, ' ').trim(); t = shortTitle(t, city).replace(/[.,;!]+$/, '').trim();
  const w = wordsOf(t);
  if (t.length < 3 || t.length > 60 || w.length > 7 || !coreOf(t).core.length) return '';
  if (/[?@#€$«»"“”]|https?:|\d{5,}|\d{1,2}[/:.]\d{2}/.test(t) || /^\d+\s|\b(\d+|dieci|cinque) (posti|luoghi|cose|ristoranti|hotel|bar|locali)\b/i.test(t)) return '';
  if (/\b(migliori|consigli|itinerario|cosa vedere|dove (?:mangiare|dormire)|guida|weekend|offerta|prenota(?:re|zione)|compleanno|cena|pranzo|colazione|aperitivo|casa (?:mia|nostra|di|dei|della)|io|noi|mamma|papa|nonn[aoi])\b/i.test(fold(t))) return '';
  if (wordsOf(city).join(' ') === w.join(' ')) return '';
  return t;
}

/** How well a found name answers the asked one: 2 it is that name, 1 it could be, 0 it is something else. */
export function nameMatch(asked, found) {
  const a = coreOf(asked), f = coreOf(found); if (!a.core.length || !f.core.length) return 0;
  const inF = a.core.filter(x => f.core.some(y => near(x, y))).length / a.core.length; const inA = f.core.filter(y => a.core.some(x => near(x, y))).length / f.core.length;
  if (a.bare) return inF === 1 && inA === 1 ? 1 : 0; // «Il Museo» alone is nobody's name
  return (inF === 1 && inA >= .5) || (inA === 1 && inF >= .6) ? 2 : inF >= .5 || inA === 1 ? 1 : 0;
}
const RANK = { amenity: 0, tourism: 0, historic: 0, shop: 1, leisure: 1, craft: 1, building: 2, man_made: 2, natural: 2, landuse: 3, office: 3, highway: 5, railway: 5 };
const addressOf = a => [[a.road || a.pedestrian || a.square, a.house_number].filter(Boolean).join(' ') || a.neighbourhood || a.suburb, a.city || a.town || a.village || a.municipality].filter(Boolean).join(', ').slice(0, 120);
/**
 * The answers of the geocoder become: { state: 'sure', spot } one place with that name, { state: 'maybe', options }
 * more branches or a name that only resembles it (whoever saved it says which), { state: 'none' }.
 */
export function judge(asked, hits) {
  const l = (hits || []).filter(h => h?.name && !['boundary', 'place'].includes(h.category)).map(h => ({ p: point(h.lat, h.lon), m: nameMatch(asked, h.name), rank: RANK[h.category] ?? 4, name: String(h.name).slice(0, 80), address: addressOf(h.address || {}) })).filter(h => h.p && h.m);
  l.sort((a, b) => b.m - a.m || a.rank - b.rank);
  const out = []; for (const h of l) if (!out.some(o => metresBetween(o, h.p) < 300)) out.push({ lat: +h.p.lat.toFixed(5), lng: +h.p.lng.toFixed(5), name: h.name, address: h.address, m: h.m });
  const strong = out.filter(o => o.m === 2); const clean = ({ m, ...o }) => o;
  if (strong.length === 1) return { state: 'sure', spot: clean(strong[0]) };
  return out.length ? { state: 'maybe', options: (strong.length ? strong : out).slice(0, 4).map(clean) } : { state: 'none' };
}

/** Nearest first; what has no point yet keeps its order, at the end. */
export const byDistance = (spots, me) => spots.map((s, k) => ({ ...s, k, m: s.at2 ? metresBetween(me, s.at2) : Infinity })).sort((a, b) => a.m - b.m || a.k - b.k);
/** The city of yours you are standing in: the nearest within `max` metres, or null. */
export function cityNear(me, cities, max = 40000) {
  return cities.map(c => ({ c, m: metresBetween(me, c) })).filter(x => x.m <= max).sort((a, b) => a.m - b.m)[0]?.c || null;
}
/** Pins that would cover each other on the screen become one with a number. `pts`: [{ id, x, y }]. */
export function gather(pts, r = 34) {
  const out = []; for (const p of pts) { const g = out.find(o => Math.hypot(o.x - p.x, o.y - p.y) < r); if (g) { g.ids.push(p.id); } else out.push({ x: p.x, y: p.y, ids: [p.id] }); }
  return out;
}
/** Which part of the map to show first: every point, without the one that is an hour away. */
export function boundsOf(pts, center) {
  if (!pts.length) return null; const mid = k => pts.map(p => p[k]).sort((a, b) => a - b)[Math.floor(pts.length / 2)]; const c = pts.length > 2 ? { lat: mid('lat'), lng: mid('lng') } : center || pts[0];
  const l = pts.filter(p => metresBetween(c, p) < 12000); const use = l.length ? l : pts;
  return [[Math.min(...use.map(p => p.lng)), Math.min(...use.map(p => p.lat))], [Math.max(...use.map(p => p.lng)), Math.max(...use.map(p => p.lat))]];
}
