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
test('any town: first in Italy, elsewhere only when Italy is not enough, only its name goes out, and a service that fails is not an answer', async () => {
  const T = (name, county, cc, type, lat, lon) => ({ name, addresstype: type, lat: String(lat), lon: String(lon), address: { county, state: 'Stato', country_code: cc } });
  const out = []; let down = false; const srv = createServer((req, res) => { const p = new URL(req.url, 'http://x').searchParams; out.push([p.get('q'), p.get('countrycodes'), p.get('featureType'), /^morethere\/1\.0/.test(req.headers['user-agent'])]);
    const it = p.get('countrycodes') === 'it'; const q = p.get('q').toLowerCase(); const list = q === 'varenna' ? (it ? [T('Varenna', 'Lecco', 'it', 'village', 46.01, 9.28)] : []) : q === 'monticello' ? (it ? [T('Monticello', 'Lecco', 'it', 'village', 45.7, 9.31), T('Monticello', 'Vicenza', 'it', 'village', 45.4, 11.6)] : [T('Monticello', 'Wayne', 'us', 'city', 36.8, -84.8)]) : q === 'hallstatt' ? (it ? [] : [T('Hallstatt', 'Gmunden', 'at', 'village', 47.56, 13.65)]) : [];
    res.writeHead(down ? 503 : 200, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(list)); }); await new Promise(r => srv.listen(0, '127.0.0.1', r));
  // Its own copy of the server's code, pointed at this pretend geocoder.
  const { execFile } = await import('node:child_process'); const run = code => new Promise((ok, no) => execFile(process.execPath, ['--input-type=module', '-e', `import { findTowns, handleTowns } from ${JSON.stringify(new URL('../preview.mjs', import.meta.url).href)}; import { judgeTown } from ${JSON.stringify(new URL('../src/lib/towns.js', import.meta.url).href)}; ${code}; process.exit(0)`], { env: { ...process.env, GEOCODER_SEARCH_URL: `http://127.0.0.1:${srv.address().port}/search`, GEOCODER_GAP_MS: '20' } }, (e, o, x) => (e ? no(new Error(x)) : ok(o.trim()))));
  const said = JSON.parse(await run(`const j = async n => { const r = judgeTown(n, await findTowns(n, true)); return [r.state, r.town?.area || (r.options || []).map(o => o.area)]; }; const r = [await j('Varenna'), await j('Monticello'), await j('Hallstatt'), await j('Boh')]; await findTowns('varenna', true); console.log(JSON.stringify(r))`));
  assert.deepEqual(said, [['sure', 'Lecco'], ['doubt', ['Lecco', 'Vicenza']], ['sure', 'Stato, Austria'], ['none', []]]);
  assert.deepEqual(out.map(o => `${o[0]}:${o[1] || ''}`), ['Varenna:it', 'Monticello:it', 'Monticello:', 'Hallstatt:it', 'Hallstatt:', 'Boh:it', 'Boh:'], 'asked once, and abroad only when needed'); assert.ok(out.every(o => o[2] === 'settlement' && o[3]));
  down = true; assert.equal(await run(`console.log(await findTowns('Varenna', true).then(() => 'answer', e => e.message))`), 'geocoder');
  assert.equal(await run(`let code; await handleTowns({ url: '/api/towns?q=Varenna', headers: {} }, { writeHead(c) { code = c; }, setHeader() {}, end() {} }); console.log(code)`), '401'); srv.close();
});
