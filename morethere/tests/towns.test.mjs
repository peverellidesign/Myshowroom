import test from 'node:test';
import assert from 'node:assert/strict';
import { judgeTown, townsFromNominatim, townsFromPhoton, areaOf, splitTown, joinTown, wellKnown, kmBetween } from '../src/lib/towns.js';
import { zoneOf, zoneLine, nearestTo, around } from '../src/lib/zone.js';
import { buildAtlas } from '../src/lib/atlas.js';

const T = (name, area, kind, lat, lng, cc = 'it') => ({ name, area, kind, lat, lng, cc });
const MONTI = [T('Monticello', 'Lecco', 'village', 45.708, 9.3141), T('Monticello', 'Novara', 'village', 45.375, 8.5968), T('Monticello', 'Vicenza', 'village', 45.396, 11.598), T('Monticello', 'Biella', 'hamlet', 45.527, 8.0044), T('Monticello', 'Corsica, Francia', 'village', 42.6172, 8.9546, 'fr'), T('Monticello', 'New York, Stati Uniti', 'town', 41.65, -74.68, 'us'), T('Monticello', 'Kentucky, Stati Uniti', 'city', 36.83, -84.85, 'us')];

test('towns: a province for Italy, a region and a country elsewhere', () => {
  assert.equal(areaOf({ county: 'Lecco', state: 'Lombardia', cc: 'IT' }), 'Lecco');
  assert.equal(areaOf({ county: 'Provincia di Imperia', state: 'Liguria', cc: 'IT' }), 'Imperia');
  assert.equal(areaOf({ county: 'Città metropolitana di Milano', cc: 'it' }), 'Milano');
  assert.equal(areaOf({ state: "Valle d'Aosta / Vallée d'Aoste", cc: 'it' }), "Valle d'Aosta");
  assert.equal(areaOf({ county: 'Alta Corsica', state: 'Corsica', cc: 'fr' }), 'Corsica, Francia');
  assert.equal(areaOf({ state: 'Wien', cc: 'at', name: 'Wien' }), 'Austria');
  assert.deepEqual(splitTown('Monticello, Corsica, Francia'), { name: 'Monticello', area: 'Corsica, Francia' }); assert.equal(joinTown('Varenna', ''), 'Varenna');
});
test('towns: the two searches become the same thing, and what is not a town is left out', () => {
  const n = townsFromNominatim([{ name: 'Varenna', addresstype: 'village', lat: '46.0100', lon: '9.2832', address: { county: 'Lecco', state: 'Lombardia', country_code: 'it' } }, { name: 'Monticello', addresstype: 'suburb', lat: '39.8', lon: '15.7', address: {} }, { name: 'X', addresstype: 'village', lat: 'no', lon: '1' }]);
  assert.deepEqual(n, [{ name: 'Varenna', area: 'Lecco', cc: 'it', kind: 'village', lat: 46.01, lng: 9.2832 }]);
  const p = townsFromPhoton({ features: [{ properties: { name: 'Varenna', osm_value: 'village', county: 'Lecco', state: 'Lombardia', countrycode: 'IT' }, geometry: { coordinates: [9.28316, 46.00998] } }] });
  assert.equal(p[0].area, 'Lecco'); assert.equal(p[0].cc, 'it'); assert.deepEqual(townsFromPhoton(null), []);
});
test('towns: one with that name is that one; more are asked about, the closest to your places first', () => {
  assert.equal(judgeTown('Varenna', [T('Varenna', 'Lecco', 'village', 46, 9.28), T('Varennes', 'Somme, Francia', 'village', 50, 2.5, 'fr')]).town.area, 'Lecco');
  const d = judgeTown('Monticello', MONTI); assert.equal(d.state, 'doubt'); assert.deepEqual(d.options.map(o => o.area), ['Lecco', 'Novara', 'Vicenza']);
  assert.equal(judgeTown('monticello', MONTI, { near: [{ lat: 45.5, lng: 11.5 }] }).options[0].area, 'Vicenza');
  assert.equal(judgeTown('Monticello', MONTI, { area: 'Novara' }).town.lat, 45.375);
  assert.equal(judgeTown('Boh', MONTI).state, 'none');
  // «Sanremo» and a hamlet called the same: the town.
  assert.equal(judgeTown('Sanremo', [T('Sanremo', 'Imperia', 'town', 43.8, 7.7), T('Sanremo', 'Cuneo', 'hamlet', 44.4, 7.6)]).town.area, 'Imperia');
  // A village and its municipality are one.
  assert.equal(judgeTown('Civenna', [T('Civenna', 'Como', 'village', 45.94, 9.27), T('Civenna', 'Como', 'municipality', 45.945, 9.275)]).state, 'sure');
});
test('towns: a well-known city needs no province, one with its name far away does', () => {
  assert.equal(wellKnown('Lisbona', { lat: 38.72, lng: -9.14 }).name, 'Lisbona'); assert.equal(wellKnown('Lisbona', { lat: 45, lng: 9 }), null); assert.equal(wellKnown('Monticello'), null);
  assert.ok(Math.abs(kmBetween({ lat: 45.46, lng: 9.19 }, { lat: 41.9, lng: 12.5 }) - 477) < 6);
});

const place = (id, title, town, x = {}) => ({ id, title, url: '', category: 'Luoghi', collection: '', created: 1, town, ...x });
test('atlas: a village nobody had heard of is on the map as soon as you save something there', () => {
  const a = buildAtlas({ items: [place('1', 'Osteria del Sole', 'Civenna, Como')] }); assert.equal(a.length, 1); assert.equal(a[0].city, 'Civenna'); assert.equal(a[0].area, 'Como'); assert.equal(a[0].key, 'civenna');
});
test('atlas: two towns with the same name stay two, and what says only the name goes to the one you meant', () => {
  const memories = [{ key: 'm', kind: 'spot', city: 'Monticello', title: 'Bar Sport', at: 5 }];
  const a = buildAtlas({ items: [place('1', 'Osteria Uno', 'Monticello, Lecco'), place('2', 'Osteria Due', 'Monticello, Vicenza'), place('3', 'Osteria Tre', 'Monticello, Vicenza')], memories, picks: { monticello: 'Lecco' } });
  assert.deepEqual(a.map(e => [e.key, e.area, e.spots.length]).sort(), [['monticello', 'Lecco', 2], ['monticello|vicenza', 'Vicenza', 2]]);
  // Nothing said yet: the one with more in it.
  const b = buildAtlas({ items: [place('1', 'Osteria Uno', 'Monticello, Lecco'), place('2', 'Osteria Due', 'Monticello, Vicenza'), place('3', 'Osteria Tre', 'Monticello, Vicenza')], memories }); assert.equal(b.find(e => e.key === 'monticello').area, 'Vicenza');
});

const marco = { id: 'm', first_name: 'Marco' }, sara = { id: 's', first_name: 'Sara' }, ugo = { id: 'u', first_name: 'Ugo' };
const lake = () => buildAtlas({ items: [place('1', 'Osteria Uno', 'Varenna, Lecco'), place('2', 'Villa Due', 'Bellano, Lecco'), place('9', 'Museo Lontano', 'Matera, Matera')], friends: [{ p: marco, items: [place('3', 'Trattoria Tre', 'Varenna, Lecco'), place('4', 'Hotel Quattro', 'Lierna, Lecco')] }], memories: [{ key: 'c', kind: 'spot', city: 'Lierna', title: 'Bar Riva', at: 3 }] });
test('zone: what is in sight, whatever town it is in, with whose it is', () => {
  const z = zoneOf(lake(), { towns: new Set(['varenna', 'bellano', 'lierna']) }); assert.equal(z.n, 5); assert.equal(z.towns.length, 3); assert.equal(zoneLine(z), '2 tuoi, 2 di Marco e 1 dalla chat');
  // A place with a point of its own counts by its point, not by its town.
  const a = lake(); const q = a.find(e => e.key === 'varenna').spots.find(s => s.title === 'Osteria Uno'); const y = zoneOf(a, { towns: new Set(['varenna']), spots: new Set(), placed: s => s.id === q.id }); assert.equal(y.n, 1); assert.equal(zoneLine(y), '1 di Marco');
  assert.equal(zoneOf(lake(), {}).n, 0);
});
test('zone: many friends are not a list of names', () => {
  assert.equal(zoneLine({ mine: 0, chat: 0, by: [{ p: marco, n: 4 }, { p: sara, n: 3 }, { p: ugo, n: 2 }] }), '4 di Marco e 5 di altri amici'); assert.equal(zoneLine({ mine: 1, chat: 0, by: [] }), '1 tuo'); assert.equal(zoneLine({ mine: 0, chat: 0, by: [{ p: marco, n: 1 }, { p: sara, n: 1 }] }), '1 di Marco e 1 di Sara');
});
test('zone: around a village with nothing, and the closest thing to an empty sea', () => {
  const at = { varenna: { lat: 46.01, lng: 9.283 }, bellano: { lat: 46.043, lng: 9.303 }, lierna: { lat: 45.957, lng: 9.304 }, matera: { lat: 40.67, lng: 16.6 } }; const a = lake(); const townAt = e => at[e.key];
  const l = around({ lat: 46.015, lng: 9.29 }, a, { townAt }); assert.equal(l.length, 5); assert.equal(l[0].e.key, 'varenna'); assert.ok(l.every(x => x.km < 10));
  assert.equal(nearestTo({ lat: 40, lng: 17 }, a, townAt).e.key, 'matera'); assert.equal(nearestTo({ lat: 40, lng: 17 }, a, townAt, 5), null);
});
