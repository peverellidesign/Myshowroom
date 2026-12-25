// Places for the stories on the map, chosen on the phone. No AI, no taste sent anywhere:
// the server returns, for a city only, a limited and varied set of public places (OpenStreetMap),
// each with the public cues it matches (cuisine, diet, drinks…). Here, with your own discoveries
// (or those a friend shares with you), they are scored and the final nine are picked.
// Tested in tests/scenarios/places.scenarios.test.mjs (M01–M06).

import { fold } from './text.js';

/** What you like, from the words in your own discoveries: each kind and the words that say it. */
export const TASTE = {
  restaurant: ['ristorante', 'trattoria', 'osteria', 'cucina', 'cena', 'pranzo', 'pizza', 'pizzeria', 'sushi', 'ramen', 'pasta', 'menu', 'chef', 'bistrot', 'restaurant', 'tavola', 'street food'],
  cafe: ['caffe', 'caffetteria', 'colazione', 'brunch', 'cappuccino', 'coffee', 'cafe', 'specialty'],
  bar: ['bar', 'cocktail', 'aperitivo', 'aperitivi', 'spritz', 'vino', 'vini', 'enoteca', 'wine', 'birra', 'pub', 'rooftop'],
  sweets: ['gelato', 'gelateria', 'pasticceria', 'dolce', 'dolci', 'torta', 'cioccolato', 'brioche', 'cornetto', 'bakery', 'forno'],
  museum: ['museo', 'mostra', 'arte', 'galleria', 'esposizione', 'museum', 'gallery', 'fondazione'],
  view: ['vista', 'panorama', 'panoramico', 'tramonto', 'belvedere', 'terrazza', 'alba', 'view'],
  nature: ['parco', 'giardino', 'lago', 'passeggiata', 'natura', 'bosco', 'sentiero', 'spiaggia', 'mare', 'trekking', 'park', 'garden'],
  books: ['libro', 'libri', 'libreria', 'bookshop', 'lettura'],
  market: ['mercato', 'mercatino', 'market', 'bazar', 'bazaar'],
  sights: ['chiesa', 'duomo', 'basilica', 'castello', 'villa', 'palazzo', 'moschea', 'monumento', 'rovine', 'tempio', 'storia', 'storico'],
  design: ['design', 'arredo', 'vintage', 'artigiano', 'artigianato', 'negozio', 'concept store', 'ceramica'],
  hotel: ['hotel', 'albergo', 'dormire', 'b&b', 'resort'],
};
/** Narrower tastes inside a kind, and how to say them. The server marks which places match each one (public tags). */
export const CUES = {
  sushi: [['sushi', 'giapponese', 'japanese', 'omakase'], 'il sushi'], ramen: [['ramen', 'udon', 'noodle', 'noodles'], 'il ramen'],
  pizza: [['pizza', 'pizzeria', 'napoletana'], 'la pizza'], pasta: [['pasta', 'trattoria', 'osteria', 'carbonara'], 'la cucina di casa'],
  burger: [['burger', 'hamburger'], 'i burger'], seafood: [['pesce', 'crudo', 'ostriche', 'seafood', 'frutti di mare'], 'il pesce'],
  vegan: [['vegano', 'vegana', 'vegan', 'plant based'], 'la cucina vegana'], vegetarian: [['vegetariano', 'vegetariana', 'vegetarian', 'veggie'], 'la cucina vegetariana'],
  coffee: [['specialty', 'specialty coffee', 'torrefazione', 'roastery', 'flat white', 'pour over'], 'il caffè fatto bene'], brunch: [['brunch', 'colazione', 'breakfast', 'pancake'], 'il brunch'],
  wine: [['vino', 'vini', 'enoteca', 'wine', 'natural wine', 'calice'], 'il vino'], cocktail: [['cocktail', 'mixology', 'speakeasy', 'negroni', 'martini'], 'i cocktail'],
  beer: [['birra', 'birre', 'craft', 'birrificio', 'brewery'], 'la birra artigianale'], icecream: [['gelato', 'gelateria'], 'il gelato'],
  rooftop: [['rooftop', 'terrazza', 'terrazzo'], 'i rooftop'], art: [['arte', 'galleria', 'contemporanea', 'mostra'], "l'arte"],
  history: [['storia', 'storico', 'antico', 'rovine', 'medievale'], 'la storia'], vintage: [['vintage', 'usato', 'second hand', 'mercatino'], 'il vintage'],
};
export const DEFAULT_KINDS = ['restaurant', 'cafe', 'sights'];

/**
 * What a list of discoveries says you love: up to 4 kinds and 5 narrower tastes, with one of the discoveries as the
 * example for each. Recency uses the real save date when there is one (a save from today counts double one from
 * two months ago); a wish counts as «mi piace» (×1.3); «Provata» only says you went (×1.1), not that you liked it.
 */
export function tasteOf(list, { now = Date.now() } = {}) {
  const score = {}; const example = {}; const cue = {}; const cueEx = {};
  (list || []).forEach((i, n) => {
    const t = ` ${fold([i.title, i.note, i.collection, i.category].join(' ')).replace(/[^a-z0-9&]+/g, ' ')} `;
    const age = Number.isFinite(i.created) ? Math.max(0, (now - i.created) / 864e5) : n; // no date: its position in the list
    const w = (1 + Math.max(0, 1 - age / 60)) * (i.wish ? 1.3 : i.done_at ? 1.1 : 1);
    for (const [k, words] of Object.entries(TASTE)) if (words.some(x => t.includes(` ${x} `))) { score[k] = (score[k] || 0) + w; if (!example[k]) example[k] = i.title; }
    for (const [c, [words]] of Object.entries(CUES)) if (words.some(x => t.includes(` ${x} `))) { cue[c] = (cue[c] || 0) + w; if (!cueEx[c]) cueEx[c] = i.title; }
  });
  const order = o => Object.keys(o).sort((a, b) => o[b] - o[a] || (a < b ? -1 : 1));
  const kinds = order(score).slice(0, 4); const cues = order(cue).slice(0, 5);
  return { kinds: kinds.length ? kinds : DEFAULT_KINDS.slice(), example, cues, cueEx, known: kinds.length > 0 };
}

export const distM = (a, b) => { const R = 6371000, t = Math.PI / 180; const x = (b.lon - a.lon) * t * Math.cos((a.lat + b.lat) / 2 * t), y = (b.lat - a.lat) * t; return Math.hypot(x, y) * R; };

/**
 * Seats by largest remainder: integer parts first, then the leftovers to the largest fractions (ties: earlier first).
 * quotas(9, [4,3,2,1]) → [3,3,2,1]. Weights of zero get nothing.
 */
export function quotas(n, weights) {
  const sum = weights.reduce((a, b) => a + b, 0); if (!sum || n <= 0) return weights.map(() => 0);
  const raw = weights.map(w => (n * w) / sum); const q = raw.map(Math.floor);
  let left = n - q.reduce((a, b) => a + b, 0);
  raw.map((r, i) => [r - Math.floor(r), i]).sort((a, b) => b[0] - a[0] || a[1] - b[1]).forEach(([, i]) => { if (left > 0 && weights[i] > 0) { q[i]++; left--; } });
  return q;
}

/**
 * The final picks from the city's candidates: only the kinds you love (in order), a place counts more for each
 * of your narrower tastes it matches; at most `max`, shared out 4-3-2-1 by largest remainder, seats a kind cannot
 * fill go to the others; never two places closer than `gap` metres (exactly `gap` is allowed); no duplicate names;
 * read in turns, one kind after the other. Nothing here says a place is open now.
 */
export function pickPlaces(pool, taste, { max = 9, gap = 90, center = null, radius = 6000 } = {}) {
  const kinds = (taste?.kinds?.length ? taste.kinds : DEFAULT_KINDS).slice(0, 4);
  const cues = (taste?.cues || []).slice(0, 5);
  const ok = p => p && p.name && Number.isFinite(p.lat) && Number.isFinite(p.lon) && !p.closed && (!center || distM(center, p) <= radius);
  const scored = (pool || []).filter(ok).map(p => { const hit = cues.filter(c => (p.cues || []).includes(c)); return { ...p, cue: hit[0] || null, score: (Number(p.base) || 0) + 2.5 * hit.length }; });
  const lanes = kinds.map(k => scored.filter(p => p.kind === k).sort((a, b) => b.score - a.score || (a.name < b.name ? -1 : 1)));
  const picked = []; const names = new Set();
  const fits = p => !names.has(fold(p.name)) && !picked.some(q => distM(q, p) < gap);
  // Seats per kind, then seats a kind could not use go to the next ones, until nothing more fits.
  let want = quotas(max, [4, 3, 2, 1].slice(0, kinds.length));
  const takeFrom = (k, n) => { let got = 0; const lane = lanes[k]; while (got < n && lane.length) { const p = lane.shift(); if (!fits(p)) continue; names.add(fold(p.name)); picked.push({ ...p, slot: k }); got++; } return got; };
  for (let round = 0; round < 4 && picked.length < max; round++) {
    const got = want.map((n, k) => takeFrom(k, n));
    const spare = want.reduce((a, n, k) => a + (n - got[k]), 0);
    if (!spare) break;
    const open = lanes.map((l, k) => (l.length ? [4, 3, 2, 1][k] : 0));
    if (!open.some(Boolean)) break;
    want = quotas(Math.min(spare, max - picked.length), open);
  }
  const order = []; const by = kinds.map((_, k) => picked.filter(p => p.slot === k));
  while (order.length < picked.length) by.forEach(l => { if (l.length) order.push(l.shift()); });
  return order.map(({ slot, score, base, cues: _c, closed, ...p }) => p);
}
