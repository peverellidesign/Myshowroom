// G01–G07: what you choose in a chat goes into the collection of its city.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { chosenIn, cityOf, cityOfAddress, collectionFor, pinsOf } from '../../src/lib/going.js';

const T0 = Date.parse('2026-12-30T10:00:00Z'); let n = 0;
const at = m => new Date(T0 + m * 60e3).toISOString();
const disc = (from, m, title, message = '') => ({ kind: 'disc', from, at: at(m), t: { id: `t${++n}`, item_title: title, message } });
const msg = (from, m, body, x = {}) => ({ kind: 'msg', from, at: at(m), m: { id: `m${++n}`, body, ...x } });
const link = q => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(q)}`;
const got = (tl, o) => chosenIn(tl, { tz: 'Europe/Rome', ...o }).map(c => c.thought?.item_title || c.pin?.name);

test('G01 una scoperta e «ci andiamo»: scelta', () => {
  for (const yes of ['Ci andiamo!', 'Andiamoci sabato', 'Bellissimo, ci voglio andare', 'Confermo', 'La prenoto', 'Andiamo!']) assert.deepEqual(got([disc('m', 0, 'Baita, Aprica'), msg('me', 5, yes)]), ['Baita, Aprica'], yes);
});
test('G02 parole che non sono una scelta', () => {
  for (const no of ['Che bello', 'Grazie!', 'Non ci andiamo mai', 'Forse ci andiamo', 'Se ci andiamo avvisami', 'Ci andiamo?', 'Andiamo a dormire', 'Ok', 'No, non mi va']) assert.deepEqual(got([disc('m', 0, 'Baita, Aprica'), msg('me', 5, no)]), [], no);
  assert.deepEqual(got([disc('m', 0, 'Baita, Aprica'), msg('m', 5, 'Ci andiamo!')]), [], 'who proposed it cannot say yes to it');
  assert.deepEqual(got([disc('m', 0, 'Baita, Aprica'), msg('me', 60 * 30, 'Ci andiamo!')]), [], 'a day later it is about something else');
});
test('G03 un sì vale se risponde a una proposta, di chiunque dei due', () => {
  assert.deepEqual(got([disc('m', 0, 'Baita, Aprica', 'Ci andiamo sabato?'), msg('me', 5, 'Sì!')]), ['Baita, Aprica']);
  assert.deepEqual(got([disc('m', 0, 'Baita, Aprica'), msg('me', 5, 'Ci andiamo sabato?'), msg('m', 6, 'Certo')]), ['Baita, Aprica']);
  assert.deepEqual(got([disc('m', 0, 'Baita, Aprica', 'Ci andiamo sabato?'), msg('me', 5, 'No, non posso'), msg('me', 9, 'Sì ho mangiato')]), []);
  const [c] = chosenIn([disc('m', 0, 'Baita, Aprica', 'Ci andiamo sabato?'), msg('me', 5, 'Sì!')], { tz: 'Europe/Rome' }); assert.equal(c.when.civil.d, 2, 'the day comes along');
});
test('G04 più proposte insieme: solo quella nominata', () => {
  const two = [disc('m', 0, 'Baita Cascina, Aprica'), disc('m', 0, 'Rifugio Cristina, Aprica')];
  assert.deepEqual(got([...two, msg('me', 5, 'Ci andiamo!')]), []); assert.deepEqual(got([...two, msg('me', 5, 'Il rifugio Cristina, confermo')]), ['Rifugio Cristina, Aprica']);
});
test('G05 un posto con 📍, il sì, il pollice e il ripensamento', () => {
  const p = msg('m', 0, `Sabato cena 📍Osteria del Lupo ?\n${link('Osteria del Lupo, Via Roma 3, Aprica, Italia')}`);
  assert.deepEqual(got([p, msg('me', 3, 'Sì')]), ['Osteria del Lupo']); assert.deepEqual(got([p], { reacts: [{ direct_id: p.m.id, user_id: 'me', emoji: '👍' }] }), ['Osteria del Lupo']); assert.deepEqual(got([p], { reacts: [{ direct_id: p.m.id, user_id: 'm', emoji: '👍' }] }), []);
  assert.deepEqual(got([p, msg('me', 3, 'Sì'), msg('m', 9, 'Annulliamo, sto male')]), []); assert.deepEqual(got([{ ...p, m: { ...p.m, forwarded: true } }, msg('me', 3, 'Sì')]), []);
  assert.equal(pinsOf('📍Bar sport e basta').length, 0, 'without a link of ours it is only text');
});
test('G06 la città: scritta nel titolo, nell’indirizzo, nelle parole, o dove stai andando', () => {
  assert.equal(cityOf({ title: 'Osteria a Lisbona' }, { near: 'Aprica' }), 'Lisbona'); assert.equal(cityOf({ title: 'Osteria', address: 'Corso Roma 12, 23031 Aprica (SO), Italia' }), 'Aprica');
  assert.equal(cityOf({ title: 'Rifugio Cristina', text: 'Ad Aprica ci andiamo?' }), 'Aprica'); assert.equal(cityOf({ title: 'Rifugio Cristina', category: 'Luoghi' }, { near: 'Aprica, Italia' }), 'Aprica');
  assert.equal(cityOf({ title: 'Lampada in vetro', category: 'Pagine' }, { near: 'Aprica' }), '', 'not somewhere to go'); assert.equal(cityOf({ title: 'Rifugio Cristina' }), ''); assert.equal(cityOfAddress('Via Roma'), '');
});
test('G07 la raccolta della città, anche con un altro nome', () => {
  const rows = [{ name: 'Idee' }, { name: 'Weekend ad Aprica' }, { name: 'Lisbona' }]; assert.equal(collectionFor(rows, 'Aprica').name, 'Weekend ad Aprica'); assert.equal(collectionFor(rows, 'lisbona').name, 'Lisbona'); assert.equal(collectionFor(rows, 'Roma'), null);
});
