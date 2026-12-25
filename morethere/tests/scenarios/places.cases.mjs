// M01–M06 as comparable cases. Baseline = the old server ranking (bench/baseline/preview.mjs) with a mocked network;
// current = composePool (server) + pickPlaces (phone).
const C = { lat: 45.81, lon: 9.08 };
const at = (dx, dy) => ({ lat: C.lat + dy / 111_320, lon: C.lon + dx / (111_320 * Math.cos(C.lat * Math.PI / 180)) });
const AMENITY = { restaurant: { amenity: 'restaurant' }, cafe: { amenity: 'cafe' }, museum: { tourism: 'museum' }, bar: { amenity: 'bar' } };
const el = (name, kind, dx, dy, tags = {}) => ({ type: 'node', ...at(dx, dy), tags: { name, ...AMENITY[kind], ...tags } });
const grid = (kind, n, off) => Array.from({ length: n }, (_, i) => el(`${kind} ${i}`, kind, off + i * 300, off));
const j = JSON.stringify;
let city = 0;
export async function placesAdapters() {
  const mock = elements => { const calls = []; globalThis.fetch = async (url, opt) => { calls.push({ url: String(url), body: String(opt?.body || '') }); if (String(url).includes('nominatim') || String(url).includes('search')) return { ok: true, json: async () => [{ lat: String(C.lat), lon: String(C.lon) }] }; return { ok: true, json: async () => ({ elements }) }; }; return calls; };
  const B = await import('../../bench/baseline/preview.mjs'); const S = await import('../../preview.mjs'); const P = await import('../../src/lib/places.js');
  return {
    base: { async run(elements, kinds, cues = []) { const calls = mock(elements); const out = await B.suggestPlaces(`Città ${++city}`, kinds, cues); return { out, sent: `/api/suggest?city=X&kinds=${kinds.join(',')}&cues=${cues.join(',')}`, calls }; } },
    cur: { async run(elements, kinds, cues = []) { const calls = mock(elements); const pool = await S.cityCandidates(`Città ${++city}`); return { out: P.pickPlaces(pool, { kinds, cues }), sent: '/api/suggest?city=X', calls }; } },
  };
}
export const PLACES_CASES = [
  { id: 'M01', title: 'coppia a 89 m → uno; 90 m esatti ammessi', async run(A) { const a = await A.run([el('Uno', 'cafe', 0, 0), el('Due', 'cafe', 89, 0)], ['cafe']); const b = await A.run([el('Uno', 'cafe', 0, 0), el('Tre', 'cafe', 90.2, 0)], ['cafe']); return { pass: a.out.length === 1 && b.out.length === 2, observed: `${a.out.length} / ${b.out.length}` }; } },
  { id: 'M02', title: 'nove posti unici, quote 3,3,2,1', async run(A) { const kinds = ['restaurant', 'cafe', 'museum', 'bar']; const r = await A.run(kinds.flatMap((k, i) => grid(k, 6, i * 900)), kinds); const q = kinds.map(k => r.out.filter(p => p.kind === k).length); return { pass: r.out.length === 9 && j(q) === j([3, 3, 2, 1]) && new Set(r.out.map(p => p.name)).size === 9, observed: `${r.out.length} posti, quote ${j(q)}` }; } },
  { id: 'M03', title: 'un tipo, 5 posti', async run(A) { const r = await A.run(grid('cafe', 5, 0), ['cafe']); return { pass: r.out.length === 5, observed: `${r.out.length}` }; } },
  { id: 'M04', title: 'dismesso escluso, nessun «aperto ora»', async run(A) { const r = await A.run([el('Vecchio', 'cafe', 0, 0, { 'disused:amenity': 'cafe' }), el('Chiuso', 'cafe', 400, 0, { opening_hours: 'closed' }), el('Nuovo', 'cafe', 900, 0)], ['cafe']); return { pass: j(r.out.map(p => p.name)) === j(['Nuovo']) && !/aperto|open/i.test(j(r.out)), observed: j(r.out.map(p => p.name)) }; } },
  { id: 'M05', title: 'doppioni e fuori raggio', async run(A) { const r = await A.run([el('Bar Roma', 'bar', 0, 0, { website: 'x' }), el('bar roma', 'bar', 40, 0), el('Lontano', 'bar', 9000, 0)], ['bar']); return { pass: j(r.out.map(p => p.name)) === j(['Bar Roma']), observed: j(r.out.map(p => p.name)) }; } },
  { id: 'M06', title: 'gusti miei/amico: cosa esce dal telefono', async run(A) { const r = await A.run(grid('restaurant', 3, 0), ['restaurant'], ['sushi', 'vegan']); const leak = /kinds|cues|sushi|vegan/.test(r.sent); return { pass: !leak, observed: r.sent }; } },
];
