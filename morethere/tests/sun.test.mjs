// «La luce lì»: the sun of a place, checked against published times (timeanddate.com, NOAA), to three minutes.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import tz from '@photostructure/tz-lookup';
import { lightOf, lightSaid, heightOf, hourThere } from '../src/lib/sun.js';
import { wantsLight, firstOf } from '../src/lib/insight.js';

const mins = s => { const [h, m] = s.split(':').map(Number); return h * 60 + m; };
test('sunrise and sunset around the world, in the time of the place', () => {
  for (const [name, lat, lng, when, rise, set] of [['Lisbona', 38.72, -9.14, Date.UTC(2027, 0, 3, 9), '07:54', '17:26'], ['New York', 40.71, -74.0, Date.UTC(2027, 5, 21, 15), '05:25', '20:31'], ['Tokyo', 35.68, 139.69, Date.UTC(2027, 5, 21, 3), '04:25', '19:00'], ['Sydney', -33.87, 151.2, Date.UTC(2027, 0, 3, 2), '05:48', '20:09'], ['Honolulu', 21.3, -157.86, Date.UTC(2027, 0, 3, 20), '07:09', '18:01']]) {
    const l = lightOf({ lat, lng }, when), z = tz(lat, lng); for (const [t, want] of [[l.rise, rise], [l.set, set]]) assert.ok(Math.abs(mins(hourThere(t, z)) - mins(want)) <= 3, `${name}: ${hourThere(t, z)} instead of ${want}`); assert.ok(l.gold > l.noon && l.gold < l.set); assert.ok(Math.abs(heightOf(l.gold, { lat, lng }) - 6) < 0.2); }
});
test('after sunset it speaks of tomorrow, after midnight of today; where the sun does not rise, of nothing', () => {
  const como = { lat: 45.81, lng: 9.08 }; assert.equal(lightOf(como, Date.UTC(2027, 0, 3, 12)).tomorrow, false); assert.equal(lightOf(como, Date.UTC(2027, 0, 3, 20)).tomorrow, true); assert.equal(lightOf(como, Date.UTC(2027, 0, 3, 1)).tomorrow, false);
  assert.equal(lightOf({ lat: 69.65, lng: 18.95 }, Date.UTC(2027, 0, 3, 9)), null); const low = lightOf({ lat: 64.14, lng: -21.9 }, Date.UTC(2027, 0, 3, 9)); assert.equal(low.gold, low.rise, 'golden all day');
  const l = lightOf(como, Date.UTC(2027, 5, 21, 9)); assert.match(lightSaid(l.gold, l, como), /dorata/); assert.equal(lightSaid(l.noon, l, como), 'Piena: il sole è alto'); assert.equal(lightSaid(l.set, l, como), 'Il tramonto');
});
test('only where you go to look: not at a table, nor in the news about a town', () => {
  for (const [x, yes] of [[{ title: 'Miradouro da Senhora do Monte, Lisbona', category: 'Luoghi', url: 'https://x' }, true], [{ title: 'Spiaggia di Varigotti', category: 'Pagine', url: 'https://x' }, true], [{ title: 'Trattoria Milanese, Milano', category: 'Luoghi', url: 'https://x' }, false], [{ title: 'Ristorante con terrazza a Bellagio', category: 'Luoghi', url: 'https://x' }, true], [{ title: 'Le botteghe storiche di Como resistono', category: 'Pagine', url: 'https://x' }, false]]) assert.equal(wantsLight(x), yes, x.title);
});
test('the first of its city, among at least twenty', () => {
  const T = Date.UTC(2027, 0, 1); const many = [...Array(30)].map((_, k) => ({ id: `i${k}`, title: `Idea ${k}`, url: `https://www.domusweb.it/${k}`, created: T - k * 864e5 })); const lis = { id: 'l', title: 'Cervejaria Ramiro, Lisbona', category: 'Luoghi', url: 'https://www.domusweb.it/r', created: T - 5e8 };
  const f = firstOf(lis, [...many, lis], { place: 'Lisbona' }); assert.deepEqual([f.strong, f.small], ['La prima a Lisbona', 'Su 31 che hai salvato']); const later = { ...lis, id: 'm', title: 'Time Out Market, Lisbona', created: T }; assert.equal(firstOf(lis, [...many, lis, later], { place: 'Lisbona' }).small, 'Poi ne è arrivata un’altra');
  assert.equal(firstOf(later, [...many, lis, later], { place: 'Lisbona' }), null, 'the second is not the first'); assert.equal(firstOf(lis, [lis], { place: 'Lisbona' }), null); const post = { id: 'p', title: 'Un articolo', url: 'https://www.ilpost.it/a', created: T }; assert.equal(firstOf(post, [...many, post]).strong, 'La prima da ilpost.it');
});
