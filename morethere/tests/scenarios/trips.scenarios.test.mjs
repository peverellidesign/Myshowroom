// «Com'è andata?»: which trips are over, and only those. «V» like viaggio.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { noteTrip, endedTrips } from '../../src/lib/trips.js';
const NOW = Date.parse('2027-01-10T10:00:00Z'); const D = 864e5; const iso = t => new Date(t).toISOString();
const here = (place, days = 1) => ({ place, mode: 'here', starts_on: null, expires_at: iso(NOW + days * D) });
const going = (place, from, to) => ({ place, mode: 'going', starts_on: iso(NOW + from * D).slice(0, 10), expires_at: iso(NOW + to * D) });

test('V01 you were there and now you are not: asked, for two weeks', () => {
  const a = noteTrip([], here('Lisbona, Portogallo'), NOW); assert.equal(endedTrips(a, NOW).length, 0, 'not while you are there');
  const b = noteTrip(a, null, NOW + 3 * D); assert.deepEqual(endedTrips(b, NOW + 3 * D).map(t => t.city), ['Lisbona']); assert.equal(b[0].ended, NOW + D, 'it ended when it ran out, not when you opened the app');
  assert.equal(endedTrips(b, NOW + 14 * D).length, 1); assert.equal(endedTrips(b, NOW + 16 * D).length, 0);
});
test('V02 a trip called off before leaving is nobody’s trip; one that had begun is', () => {
  const plan = noteTrip([], going('Kyoto', 20, 30), NOW); assert.deepEqual(noteTrip(plan, null, NOW + 5 * D), []); assert.equal(endedTrips(noteTrip(plan, null, NOW + 31 * D), NOW + 31 * D).length, 1);
});
test('V03 «ci vado» and then «sono qui» is one trip; from one city to the next, the first is over', () => {
  let l = noteTrip([], going('Roma', 0, 4), NOW); l = noteTrip(l, here('Roma'), NOW + D / 2); assert.equal(l.length, 1); l = noteTrip(l, here('Napoli'), NOW + D); assert.deepEqual(endedTrips(l, NOW + D).map(t => t.city), ['Roma']);
});
test('V04 back in the same city: not asked while you are there, asked once afterwards', () => {
  let l = noteTrip(noteTrip([], here('Como'), NOW), null, NOW + 2 * D); l = noteTrip(l, here('Como', 5), NOW + 3 * D); assert.equal(endedTrips(l, NOW + 3 * D).length, 0); l = noteTrip(l, null, NOW + 6 * D); assert.equal(endedTrips(l, NOW + 6 * D).length, 1);
});
test('V05 the same news twice changes nothing; the list never grows without end', () => {
  const a = noteTrip([], here('Como'), NOW); assert.deepEqual(noteTrip(a, here('Como'), NOW), a); let l = []; for (let k = 0; k < 30; k++) l = noteTrip(l, here(`Città${k}`), NOW + k * 1000); assert.ok(l.length <= 8);
});
