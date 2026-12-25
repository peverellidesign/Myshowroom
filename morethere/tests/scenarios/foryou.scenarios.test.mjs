// F01–F08: «Per te». Pure parts in src/lib/foryou.js; network mocked.
import test from 'node:test';
import assert from 'node:assert/strict';
import { topicsOf, visibleCards, composeCards, canonicalUrl, latestOnly } from '../../src/lib/foryou.js';

const NOW = Date.parse('2026-12-25T13:00:00Z');
const it = (title, url, extra = {}) => ({ title, url, created: NOW - 864e5, ...extra });
const names = r => r.map(t => t.topic);

test('F01 «Rolex Daytona» sei volte in un solo post → sotto soglia', () => {
  assert.deepEqual(topicsOf([it('Rolex Daytona, Rolex Daytona, Rolex Daytona. Rolex Daytona! Rolex Daytona? Rolex Daytona', 'https://a.it/1')], { now: NOW }), []);
  // copies of the same link count once
  assert.deepEqual(topicsOf([it('Rolex Daytona nuovo', 'https://a.it/1?utm_source=x'), it('Rolex Daytona nuovo', 'https://www.a.it/1')], { now: NOW }), []);
});
test('F02 «New York» e «New Balance» restano distinti; Rolex e Rolex Daytona non doppi', () => {
  const r = topicsOf([it('Weekend a New York', 'https://a.it/1'), it('Musei di New York', 'https://a.it/2'), it('Scarpe New Balance 990', 'https://a.it/3'), it('Le New Balance più belle', 'https://a.it/4')], { now: NOW });
  assert.ok(names(r).includes('New York') && names(r).includes('New Balance'));
  assert.ok(!names(r).includes('New'));
  const w = topicsOf([it('Il Rolex Daytona del 1970', 'https://a.it/5'), it('Prezzo del Rolex Daytona', 'https://a.it/6'), it('Asta Rolex Submariner', 'https://a.it/7')], { now: NOW });
  const rx = names(w).filter(t => /rolex/i.test(t));
  assert.equal(rx.length, 1, JSON.stringify(rx));
});
test('F03 notizia di 29 ore riaperta dalla cache 2 ore dopo → esclusa a 31 ore', () => {
  const card = { kind: 'news', title: 'x', url: 'https://n.it/a', at: NOW - 29 * 3600e3 };
  assert.equal(visibleCards([card], { now: NOW }).length, 1);
  assert.equal(visibleCards([card], { now: NOW + 2 * 3600e3 }).length, 0);
});
test('F04 scartata, poi riaperta offline → non torna', () => {
  const cards = [{ kind: 'place', title: 'Osteria', url: 'https://maps.example/osteria?utm_medium=x' }];
  const gone = ['https://maps.example/osteria'];
  assert.equal(visibleCards(cards, { now: NOW, gone }).length, 0);
});
test('F05 doppioni con parametri di tracciamento → uno; due articoli distinti restano', () => {
  const at = NOW - 3600e3;
  const r = composeCards([], [[{ kind: 'news', url: 'https://n.it/a?utm_source=g&x=1', at }, { kind: 'news', url: 'https://www.n.it/a?x=1&fbclid=9', at }, { kind: 'news', url: 'https://n.it/b', at }]]);
  assert.deepEqual(r.map(c => canonicalUrl(c.url)), ['https://n.it/a?x=1', 'https://n.it/b']);
});
test('F06 posti giù, 20 notizie → solo notizie, massimo 14, niente riempitivi', () => {
  const lists = Array.from({ length: 4 }, (_, t) => Array.from({ length: 5 }, (_, i) => ({ kind: 'news', url: `https://n.it/${t}/${i}`, at: NOW })));
  const r = composeCards([], lists);
  assert.ok(r.length <= 14 && r.every(c => c.kind === 'news'));
  assert.equal(visibleCards([...r, { kind: 'wiki', url: 'https://it.wikipedia.org/wiki/X' }], { now: NOW }).length, r.length);
});
test('F07 note private con il nome di un amico → nessun tema in rete', () => {
  const items = [
    { title: 'Appunti', note: 'Cena con Giulia Rossi da Giulia Rossi', created: NOW }, { title: 'Idea', note: 'Regalo per Giulia Rossi', created: NOW },
    it('Mostra di Giulia Rossi alla Triennale', 'https://a.it/1'), it('Intervista a Giulia Rossi', 'https://a.it/2'),
  ];
  assert.deepEqual(topicsOf(items, { now: NOW, exclude: ['Giulia Rossi'] }), []);
  // own notes never count, even without the exclusion
  assert.deepEqual(topicsOf(items.slice(0, 2), { now: NOW }), []);
});
test('F08 Como → Lugano veloce, la risposta di Como arriva per ultima → resta Lugano', async () => {
  const latest = latestOnly(); let shown = null;
  const ask = (city, ms) => { const ok = latest(); return new Promise(r => setTimeout(r, ms)).then(() => { if (ok()) shown = city; }); };
  await Promise.all([ask('Como', 30), ask('Lugano', 5)]);
  assert.equal(shown, 'Lugano');
});
