// M01–M06: map story suggestions. Picks on the phone (src/lib/places.js), city-only request (src/lib/api.js),
// public candidates on the server (preview.mjs composePool). Network mocked.
import test from 'node:test';
import assert from 'node:assert/strict';
import { pickPlaces, quotas, tasteOf, distM } from '../../src/lib/places.js';
import { composePool } from '../../preview.mjs';

const C = { lat: 45.81, lon: 9.08 };
const at = (dx, dy) => ({ lat: C.lat + dy / 111_320, lon: C.lon + dx / (111_320 * Math.cos(C.lat * Math.PI / 180)) });
const P = (name, kind, dx, dy, extra = {}) => ({ name, kind, ...at(dx, dy), cues: [], base: 1, ...extra });
const grid = (kind, n, off) => Array.from({ length: n }, (_, i) => P(`${kind} ${i}`, kind, off + i * 300, off));

test('M01 89 m → al massimo uno; 90 m esatti sono ammessi', () => {
  const a = P('Uno', 'cafe', 0, 0), b89 = P('Due', 'cafe', 89, 0), b90 = P('Tre', 'cafe', 90.15, 0);
  const t = { kinds: ['cafe'], cues: [] };
  assert.equal(pickPlaces([a, b89], t).length, 1);
  assert.ok(distM(a, b90) >= 90 && distM(a, b90) < 90.5);
  assert.equal(pickPlaces([a, b90], t).length, 2);
});
test('M02 nove posti unici, quote 3,3,2,1', () => {
  assert.deepEqual(quotas(9, [4, 3, 2, 1]), [3, 3, 2, 1]);
  const kinds = ['restaurant', 'cafe', 'museum', 'bar'];
  const pool = kinds.flatMap((k, i) => grid(k, 6, i * 2000));
  const out = pickPlaces(pool, { kinds, cues: [] });
  assert.equal(out.length, 9);
  assert.equal(new Set(out.map(p => p.name)).size, 9);
  assert.deepEqual(kinds.map(k => out.filter(p => p.kind === k).length), [3, 3, 2, 1]);
  assert.deepEqual(out.slice(0, 4).map(p => p.kind), kinds); // alternation
});
test('M03 un solo tipo con 5 posti → 5 unici; quote non usate redistribuite', () => {
  assert.equal(pickPlaces(grid('cafe', 5, 0), { kinds: ['cafe'], cues: [] }).length, 5);
  const out = pickPlaces([...grid('restaurant', 2, 0), ...grid('cafe', 12, 3000)], { kinds: ['restaurant', 'cafe'], cues: [] });
  assert.equal(out.length, 9); assert.equal(out.filter(p => p.kind === 'restaurant').length, 2);
});
test('M04 posto dismesso escluso; nessuna affermazione «aperto ora»', () => {
  const out = pickPlaces([P('Vecchio', 'cafe', 0, 0, { closed: true }), P('Nuovo', 'cafe', 500, 0)], { kinds: ['cafe'], cues: [] });
  assert.deepEqual(out.map(p => p.name), ['Nuovo']);
  assert.ok(!JSON.stringify(out).match(/open|aperto/i));
});
test('M05 il ripiego non reintroduce doppioni né posti fuori raggio', () => {
  const found = [P('Bar Roma', 'bar', 0, 0, { base: 3 }), P('bar roma', 'bar', 40, 0, { base: 1 }), P('Lontano', 'bar', 9000, 0), { name: 'Senza coordinate', kind: 'bar', cues: [], base: 1 }];
  const pool = composePool(found, C, { radius: 6000 });
  assert.deepEqual(pool.map(p => p.name), ['Bar Roma']);
  assert.equal(pickPlaces([...pool, P('Lontano', 'bar', 9000, 0)], { kinds: ['bar'], cues: [] }, { center: C }).length, 1);
});
test('M06 i miei gusti e quelli di un amico: si cambia sul telefono, esce solo la città', async () => {
  const calls = [];
  globalThis.fetch = async (url, opt) => { calls.push({ url: String(url), body: opt?.body ?? null }); return { ok: true, json: async () => ({ places: [P('Sushi Zen', 'restaurant', 0, 0, { cues: ['sushi'] }), P('Pizzeria Uno', 'restaurant', 800, 0, { cues: ['pizza'], base: 2 })] }) }; };
  const { makeSuggestClient } = await import('./suggest-client.mjs');
  const api = makeSuggestClient();
  const mine = tasteOf([{ title: 'Omakase da Ken, sushi', note: 'Con Giulia', created: Date.now() }]);
  const friend = tasteOf([{ title: 'Pizzeria napoletana', created: Date.now() }]);
  const pool = await api.suggestPlaces('Como');
  const a = pickPlaces(pool, mine)[0].name; const pool2 = await api.suggestPlaces('Como'); const b = pickPlaces(pool2, friend)[0].name;
  assert.equal(a, 'Sushi Zen'); assert.equal(b, 'Pizzeria Uno');
  assert.equal(calls.length, 1, 'una sola richiesta per città');
  const u = new URL(calls[0].url, 'http://x');
  assert.deepEqual([...u.searchParams.keys()], ['city']);
  assert.ok(!/sushi|pizza|giulia|omakase|restaurant/i.test(calls[0].url + calls[0].body));
});

// Photos for places: only free pictures from Wikimedia Commons, of that place.
test('P-photo: Commons only, the place by name first, otherwise only right there', async () => {
  const { photoOfTags, choosePlacePhoto, photonPlaces } = await import('../../preview.mjs');
  assert.match(photoOfTags({ wikimedia_commons: 'File:A Brasileira.jpg' }), /^https:\/\/commons\.wikimedia\.org\/wiki\/Special:FilePath\/A_Brasileira\.jpg/);
  assert.equal(photoOfTags({ image: 'https://example.com/foto.jpg' }), '', 'never a picture from another site');
  const hits = [{ title: 'File:Rua Augusta 2019.jpg', dist: 12 }, { title: 'File:Taberna da Rua das Flores interior.jpg', dist: 40 }, { title: 'File:Map.svg', dist: 3 }];
  assert.match(choosePlacePhoto('Taberna da Rua das Flores', hits), /Taberna_da_Rua_das_Flores/, 'the one named after the place');
  assert.match(choosePlacePhoto('Cervejaria X', hits), /Rua_Augusta/, 'else the closest, within 25 m');
  assert.equal(choosePlacePhoto('Cervejaria X', [{ title: 'File:Far.jpg', dist: 60 }]), '', 'nothing far away and unnamed');
  assert.deepEqual(photonPlaces({ features: [{ properties: { name: 'Firuz', street: 'Via Torino', housenumber: '5', city: 'Milano', osm_key: 'amenity', osm_value: 'restaurant' } }] }), [{ name: 'Firuz', address: 'Via Torino 5, Milano', kind: 'Ristorante' }]);
});
test('P-photo: Openverse only when the title names the place', async () => {
  const { chooseOpenverse } = await import('../../preview.mjs');
  const res = [{ title: 'Lisbon street at night', thumbnail: 'https://api.openverse.org/v1/images/1/thumb/' }, { title: 'Cervejaria Ramiro, Lisboa', thumbnail: 'https://api.openverse.org/v1/images/2/thumb/' }];
  assert.equal(chooseOpenverse('Cervejaria Ramiro', res), 'https://api.openverse.org/v1/images/2/thumb/');
  assert.equal(chooseOpenverse('Taberna Sal Grosso', res), '', 'never a random picture of the city');
});
