// The street map on our server: what goes out to the public geocoder, one request at a time, and nothing twice.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';

let geo; const seen = [];
const CITY = { milano: [45.46, 9.19], lisbona: [38.72, -9.14] };
before(async () => {
  geo = createServer((req, res) => { const p = new URL(req.url, 'http://x').searchParams; seen.push({ at: Date.now(), q: p.get('q'), box: p.get('viewbox'), ua: req.headers['user-agent'], keys: [...p.keys()], cookie: req.headers.cookie });
    const c = CITY[p.get('q')]; const out = c ? [{ name: p.get('q'), lat: c[0], lon: c[1], category: 'boundary' }] : p.get('q') === 'Trattoria Masuelli' ? [{ name: 'Trattoria Masuelli', lat: '45.4563953', lon: '9.2171851', category: 'amenity', address: { road: 'Viale Umbria', house_number: '80', city: 'Milano' } }] : p.get('q') === 'Kinkaku-ji' ? [{ name: 'Kinkaku-ji', lat: '45.5', lon: '9.2', category: 'tourism' }] : [];
    res.writeHead(p.get('q') === 'Rotto Davvero' ? 500 : 200, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(out)); });
  await new Promise(r => geo.listen(0, '127.0.0.1', r));
  process.env.GEOCODER_SEARCH_URL = `http://127.0.0.1:${geo.address().port}/search`; process.env.GEOCODER_GAP_MS = '120';
});
after(() => geo?.close());

test('only the name of the place and its city go out, with our real name, and never twice', async () => {
  const { findSpot } = await import('../preview.mjs');
  const [a, b] = await Promise.all([findSpot('Trattoria Masuelli', 'Milano'), findSpot('Trattoria  Masuelli ', 'milano')]);
  assert.equal(a.state, 'sure'); assert.deepEqual(a.spot, { lat: 45.4564, lng: 9.21719, name: 'Trattoria Masuelli', address: 'Viale Umbria 80, Milano' }); assert.deepEqual(b, a);
  await findSpot('Trattoria Masuelli', 'Milano'); assert.deepEqual(seen.map(s => s.q), ['milano', 'Trattoria Masuelli'], 'two people and a second visit: one search');
  assert.ok(seen.every(s => /^morethere\/1\.0 \(\+https:/.test(s.ua) && !s.cookie)); assert.equal(seen[1].box, '8.84,45.73,9.54,45.19'); assert.deepEqual(seen[1].keys.sort(), ['accept-language', 'addressdetails', 'bounded', 'format', 'limit', 'q', 'viewbox']);
});
test('written there without «Tempio»: tried once more; nothing found is remembered too', async () => {
  const { findSpot } = await import('../preview.mjs'); seen.length = 0;
  assert.equal((await findSpot('Tempio Kinkaku-ji', 'Milano')).state, 'sure'); assert.deepEqual(seen.map(s => s.q), ['Tempio Kinkaku-ji', 'Kinkaku-ji']);
  seen.length = 0; assert.equal((await findSpot('Osteria Inventata', 'Milano')).state, 'none'); await findSpot('Osteria Inventata', 'Milano'); assert.equal(seen.length, 2);
});
test('however many ask together, the requests leave one at a time; what someone is looking at goes first', async () => {
  const { findSpot, coordsOf, geocoderTurn } = await import('../preview.mjs'); seen.length = 0;
  const all = ['Alfa Uno', 'Beta Due', 'Gamma Tre', 'Delta Quattro'].map(n => findSpot(n, 'Milano')); await new Promise(r => setTimeout(r, 10)); const soon = coordsOf('lisbona');
  await soon; const k = seen.findIndex(s => s.q === 'lisbona'); assert.ok(k <= 2, `the city someone opened waits for ${k} places`); await Promise.all(all);
  for (let i = 1; i < seen.length; i++) assert.ok(seen[i].at - seen[i - 1].at >= 100, `gap ${seen[i].at - seen[i - 1].at}`);
  const line = Array.from({ length: 45 }, () => geocoderTurn(false).then(() => 'ok', e => e.message)); assert.ok((await Promise.race(line.slice(-1))) === 'geocoder_busy', 'a line too long is refused');
});
test('a service that is down is an error, not «this place does not exist»', async () => {
  const { findSpot } = await import('../preview.mjs'); await assert.rejects(findSpot('Rotto Davvero', 'Milano'), /geocoder/);
});
test('only signed-in people can ask', async () => {
  const { handleSpot } = await import('../preview.mjs');
  const r = await new Promise(done => { const res = { writeHead(s) { this.s = s; }, end() { done(this.s); } }; handleSpot({ url: '/api/spot?name=Trattoria&city=Milano', headers: {} }, res); }); assert.equal(r, 401);
});
test('«Dov’è?» looks only in and around the city, sent as the city’s centre', async () => {
  let asked; const ph = createServer((req, res) => { asked = new URL(req.url, 'http://x').searchParams; res.writeHead(200, { 'Content-Type': 'application/json' }); res.end(JSON.stringify({ features: [{ properties: { name: 'Ponto Final', street: 'Rua do Ginjal', housenumber: '72', city: 'Almada', osm_key: 'amenity', osm_value: 'restaurant' }, geometry: { coordinates: [-9.15971, 38.68531] } }] })); });
  await new Promise(r => ph.listen(0, '127.0.0.1', r)); process.env.PHOTON_URL = `http://127.0.0.1:${ph.address().port}/api`;
  const { searchPlaces } = await import('../preview.mjs?photon'); const [a] = await searchPlaces('Ponto Final', 'Lisbona'); ph.close();
  assert.deepEqual([a.name, a.address, a.lat, a.lng], ['Ponto Final', 'Rua do Ginjal 72, Almada', 38.68531, -9.15971]); assert.equal(asked.get('q'), 'ponto final'); assert.equal(asked.get('bbox'), '-9.49,38.45,-8.79,38.99'); assert.equal(asked.get('lat'), '38.72');
});
