// U01–U07: «Aggiornamenti» on a discovery (src/lib/foryou.js: updateTopicOf, pickUpdates, agoLabel).
import test from 'node:test';
import assert from 'node:assert/strict';
import { updateTopicOf, pickUpdates, agoLabel } from '../../src/lib/foryou.js';

const NOW = Date.parse('2026-12-25T12:00:00Z');
const h = n => NOW - n * 3600e3;

test('U01 argomento: il nome proprio più completo del titolo di un link', () => {
  assert.equal(updateTopicOf({ url: 'https://x.it/a', title: 'Rolex Daytona, il cronografo più amato' }), 'Rolex Daytona');
  assert.equal(updateTopicOf({ url: 'https://x.it/a', title: 'La lampada di Gae Aulenti' }), 'Gae Aulenti');
  assert.equal(updateTopicOf({ url: 'https://x.it/a', title: 'Weekend a New York' }), 'New York');
});
test('U02 niente argomento per note, foto e titoli senza nomi: nulla esce dal telefono', () => {
  assert.equal(updateTopicOf({ title: 'Rolex Daytona' }), '', 'a note without a link');
  assert.equal(updateTopicOf({ url: 'file:///x', title: 'Rolex Daytona' }), '');
  assert.equal(updateTopicOf({ url: 'https://x.it/a', title: 'ricetta del risotto' }), '');
});
test('U03 il nome di un amico non diventa mai l’argomento', () => {
  assert.equal(updateTopicOf({ url: 'https://x.it/a', title: 'Edoardo Rossi alla mostra di Gae Aulenti' }, { exclude: ['Edoardo Rossi'] }), 'Gae Aulenti');
});
test('U04 solo notizie che nominano l’argomento, dalla più recente', () => {
  const r = pickUpdates([
    { title: 'Rolex Daytona, il nuovo modello a Ginevra', url: 'https://n.it/1', source: 'A', at: h(30) },
    { title: 'Orologi: il mercato del lusso rallenta', url: 'https://n.it/2', source: 'B', at: h(1) },
    { title: 'Il Rolex Daytona del 1970 battuto all’asta', url: 'https://n.it/3', source: 'C', at: h(2) },
  ], { topic: 'Rolex Daytona' });
  assert.deepEqual(r.map(c => c.url), ['https://n.it/3', 'https://n.it/1']);
});
test('U05 senza la pagina salvata e senza copie (stesso link con tracciamento o stesso titolo)', () => {
  const r = pickUpdates([
    { title: 'Gae Aulenti, la mostra a Milano', url: 'https://n.it/mostra?utm_source=x', source: 'A', at: h(1) },
    { title: 'Gae Aulenti, la mostra a Milano', url: 'https://altro.it/copia', source: 'B', at: h(2) },
    { title: 'Gae Aulenti: la lampada Pipistrello compie 60 anni', url: 'https://www.n.it/mia/', source: 'C', at: h(3) },
  ], { topic: 'Gae Aulenti', selfUrl: 'https://n.it/mia' });
  assert.deepEqual(r.map(c => c.source), ['A']);
});
test('U06 al massimo tre, link solo https, voci malformate scartate', () => {
  const many = Array.from({ length: 8 }, (_, k) => ({ title: `Nvidia, notizia ${k}`, url: `https://n.it/${k}`, source: 'S', at: h(k) }));
  assert.equal(pickUpdates([...many, { title: 'Nvidia x', url: 'http://n.it/x', at: h(0) }, null, { title: 'Nvidia y' }], { topic: 'Nvidia' }).length, 3);
  assert.deepEqual(pickUpdates(many, { topic: '' }), []);
});
test('U07 etichetta del tempo', () => {
  assert.equal(agoLabel(NOW - 20e3, NOW), 'adesso');
  assert.equal(agoLabel(NOW - 12 * 60e3, NOW), '12 min fa');
  assert.equal(agoLabel(h(1), NOW), '1 ora fa');
  assert.equal(agoLabel(h(5), NOW), '5 ore fa');
  assert.equal(agoLabel(h(30), NOW), 'ieri');
  assert.equal(agoLabel(h(24 * 4), NOW), '4 giorni fa');
});
