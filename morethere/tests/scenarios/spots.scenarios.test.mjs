// The street map: what may be asked, which answer is really that place, distances. «P» like punto.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { publicName, nameMatch, judge, pointInUrl, metresBetween, distanceLabel, byDistance, cityNear, gather, boundsOf } from '../../src/lib/spots.js';

const it = (title, x = {}) => ({ title, category: 'Luoghi', ...x });
const h = (name, lat, lon, x = {}) => ({ name, lat: String(lat), lon: String(lon), category: 'amenity', address: { road: 'Via Uno', house_number: '1', city: 'Milano' }, ...x });

test('P01 only the public name of a place may leave, without the city and the site it was saved from', () => {
  assert.equal(publicName(it('Trattoria Masuelli, Milano'), 'Milano'), 'Trattoria Masuelli');
  assert.equal(publicName(it('Cervejaria Ramiro | O melhor marisco de Lisboa'), 'Lisbona'), 'Cervejaria Ramiro');
  assert.equal(publicName(it('Taberna da Rua das Flores a Lisbona'), 'Lisbona'), 'Taberna da Rua das Flores');
  assert.equal(publicName(it('Fondazione Prada (chiuso il martedì), Milano'), 'Milano'), 'Fondazione Prada');
});
test('P02 sentences, lists, phone numbers, people and your own words never leave', () => {
  for (const t of ['I 10 ristoranti migliori di Milano', '7 posti dove mangiare a Milano', 'Cena da Anna, Milano', 'Compleanno di Marco al ristorante, Milano', 'Casa di Giulia, Milano', 'Chiama 3331234567 per il ristorante, Milano', 'Hotel Milano prenotazione', 'Ristorante alle 20:30, Milano', 'Dove dormire a Milano', 'Milano', 'Ristorante, il migliore? Milano', 'Da mamma e papa, Milano', 'Weekend a Milano: hotel e musei', 'Museo, scrivere a info@museo.it']) assert.equal(publicName(it(t), 'Milano'), '', t);
  assert.equal(publicName({ title: 'Ricetta del risotto, Milano', category: 'Cucina' }, 'Milano'), '', 'not a place');
  assert.equal(publicName(it('Trattoria Masuelli'), ''), '');
});
test('P03 the same name in other words is the same place; a similar one is only a maybe', () => {
  for (const [a, b] of [['Trattoria Masuelli', 'Trattoria Masuelli'], ['Museo del Azulejo', 'Museu Nacional do Azulejo'], ['Hotel Memmo Alfama', 'Memmo Alfama'], ['Bar Pensão Amor', 'Pensao Amor'], ['Ristorante Ponto Final', 'Ponto Final']]) assert.equal(nameMatch(a, b), 2, `${a} / ${b}`);
  assert.equal(nameMatch('Trattoria Masuelli', 'Trattoria Milanese'), 0); assert.equal(nameMatch('Colosseo', 'Colosseo – Fori Imperiali'), 1); assert.equal(nameMatch('Il Museo', 'Museo'), 1); assert.equal(nameMatch('Il Museo', 'Museo Diocesano'), 0);
});
test('P04 one place with that name is sure, more branches are asked, nothing is guessed', () => {
  const one = judge('Trattoria Masuelli', [h('Trattoria Masuelli', 45.4564, 9.2172)]); assert.equal(one.state, 'sure'); assert.deepEqual(one.spot, { lat: 45.4564, lng: 9.2172, name: 'Trattoria Masuelli', address: 'Via Uno 1, Milano' });
  const more = judge('Pasticceria Marchesi', [h('Pasticceria Marchesi', 45.4655, 9.1807), h('Pasticceria Marchesi', 45.4683, 9.195), h('Pasticceria Marchesi', 45.4654, 9.1901)]); assert.equal(more.state, 'maybe'); assert.equal(more.options.length, 3); assert.ok(!('m' in more.options[0]));
  assert.equal(judge('Trattoria Masuelli', [h('Osteria del Ponte', 45.4, 9.2)]).state, 'none'); assert.equal(judge('Trattoria Masuelli', []).state, 'none');
  assert.equal(judge('Flores', [h('Flores', 38.7, -9.1, { category: 'boundary' })]).state, 'none', 'a district is not a place to eat');
});
test('P05 the monument wins over its street and its station, and they are one place', () => {
  const r = judge('Colosseo', [h('Colosseo', 41.8909, 12.4919, { category: 'highway' }), h('Colosseo', 41.8903, 12.4924, { category: 'historic' }), h('Colosseo', 41.8913, 12.4913, { category: 'railway' })]);
  assert.equal(r.state, 'sure'); assert.equal(r.spot.lat, 41.8903);
});
test('P06 a link to a map already says where it is: nothing is asked', () => {
  assert.deepEqual(pointInUrl('https://www.google.com/maps/place/Trattoria+Masuelli/@45.4550,9.2100,17z/data=!3m1!4b1!4m6!3m5!1s0x0!8m2!3d45.4563953!4d9.2171851'), { lat: 45.4563953, lng: 9.2171851 });
  assert.deepEqual(pointInUrl('https://maps.apple.com/?ll=38.7202,-9.1357&q=Ramiro'), { lat: 38.7202, lng: -9.1357 }); assert.deepEqual(pointInUrl('https://www.openstreetmap.org/?mlat=45.8189&mlon=9.0654#map=17/45.8/9.06'), { lat: 45.8189, lng: 9.0654 });
  for (const u of ['https://www.google.com/maps/search/?api=1&query=Taberna', 'https://ristorante.it/@45.4,9.2', 'https://maps.apple.com/?ll=95.1,9.2', 'non un link', '', 'https://www.google.com/maps/place/%E0%A4%A']) assert.equal(pointInUrl(u), null, u);
});
test('P07 distances are right, and said as one would say them', () => {
  const duomo = { lat: 45.4642, lng: 9.19 }, masuelli = { lat: 45.4564, lng: 9.2172 }; const m = metresBetween(duomo, masuelli); assert.ok(m > 2200 && m < 2350, String(m));
  for (const [n, t] of [[3, '10 m'], [84, '80 m'], [994, '990 m'], [996, '1 km'], [1240, '1,2 km'], [3000, '3 km'], [9960, '10 km'], [14200, '14 km']]) assert.equal(distanceLabel(n), t);
  assert.equal(distanceLabel(350, true), 'circa 1 km', 'a rough position never promises metres');
});
test('P08 nearest first; what has no point stays at the end, in its order', () => {
  const l = byDistance([{ id: 'a' }, { id: 'far', at2: { lat: 45.5, lng: 9.2 } }, { id: 'b' }, { id: 'near', at2: { lat: 45.4643, lng: 9.19 } }], { lat: 45.4642, lng: 9.19 });
  assert.deepEqual(l.map(x => x.id), ['near', 'far', 'a', 'b']);
});
test('P09 the city you are standing in, or none', () => {
  const c = [{ city: 'Milano', lat: 45.46, lng: 9.19 }, { city: 'Como', lat: 45.81, lng: 9.09 }]; assert.equal(cityNear({ lat: 45.8, lng: 9.08 }, c).city, 'Como'); assert.equal(cityNear({ lat: 41.9, lng: 12.5 }, c), null);
});
test('P10 pins that would cover each other become one; the first view leaves out what is an hour away', () => {
  assert.deepEqual(gather([{ id: 1, x: 0, y: 0 }, { id: 2, x: 10, y: 10 }, { id: 3, x: 90, y: 0 }]).map(g => g.ids), [[1, 2], [3]]);
  const b = boundsOf([{ lat: 38.72, lng: -9.13 }, { lat: 38.71, lng: -9.14 }, { lat: 38.7, lng: -9.2 }, { lat: 38.8, lng: -9.45 }], { lat: 38.72, lng: -9.14 }); assert.deepEqual(b, [[-9.2, 38.7], [-9.13, 38.72]]); assert.equal(boundsOf([], null), null);
});
