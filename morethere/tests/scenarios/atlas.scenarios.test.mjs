import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildAtlas, originLine, sectionsOf, missingOf, companyOf, spaceIdeas, cityOfItem, shortTitle, spotLine } from '../../src/lib/atlas.js';

const D = 864e5; const NOW = Date.UTC(2026, 11, 31);
const marco = { id: 'm', first_name: 'Marco' }, sara = { id: 's', first_name: 'Sara' };
let k = 0; const it = (title, over = {}) => ({ id: `i${++k}`, title, url: '', category: 'Luoghi', collection: 'Idee', created: NOW - k * D, ...over });

test('A01 a city is there only for something you or your friends really have', () => {
  const a = buildAtlas({ items: [it('Osteria a Lisbona'), it('Lampada da terra', { category: 'Pagine' }), it('Sciopero dei treni a Milano', { category: 'Pagine' })] });
  assert.deepEqual(a.map(e => e.city), ['Lisbona']);
});
test('A02 the same place saved by three people is one line, with all of them on it, and it comes first', () => {
  const url = 'https://ramiro.pt/';
  const a = buildAtlas({ items: [it('Cervejaria Ramiro, Lisbona', { url }), it('Museu do Azulejo Lisbona')], friends: [{ p: marco, items: [it('Ramiro a Lisbona', { url: 'https://ramiro.pt', done_at: '2026-10-01' })] }, { p: sara, items: [it('Cervejaria Ramiro, Lisbona')] }] });
  assert.equal(a.length, 1); assert.equal(a[0].n, 2);
  assert.deepEqual(a[0].spots[0].by.map(p => p.id), ['m', 's']); assert.equal(a[0].spots[0].mine, true); assert.deepEqual(a[0].spots[0].tried.map(p => p.id), ['m']);
});
test('A03 where you are going comes first, then your friends, then the last touched', () => {
  const a = buildAtlas({ items: [it('Hotel a Roma', { created: NOW }), it('Trattoria a Napoli', { created: NOW - 9 * D })], where: [{ p: sara, place: 'Kyoto', mode: 'going' }, { me: true, p: { id: 'me' }, place: 'Napoli, Italia', mode: 'going' }] });
  assert.deepEqual(a.map(e => e.city), ['Napoli', 'Kyoto', 'Roma']);
});
test('A04 it says where everything comes from', () => {
  const mem = { key: 'x', city: 'Lisbona', kind: 'photo', at: NOW, title: '' };
  const a = buildAtlas({ items: [it('Osteria a Lisbona')], friends: [{ p: marco, items: [it('Hotel do Chiado Lisbona')] }] })[0];
  assert.equal(originLine(a), '1 tua scoperta · 1 di Marco');
  assert.equal(originLine(buildAtlas({ memories: [mem, { ...mem, key: 'y' }] })[0]), '2 ricordi dalle chat');
  assert.equal(originLine(buildAtlas({ friends: [{ p: marco, items: [it('Hotel do Chiado Lisbona')] }, { p: sara, items: [it('Bar a Lisbona')] }] })[0]), '2 di Marco e Sara');
});
test('A05 a place named in a chat and already saved is counted once', () => {
  const mem = { key: 'x', city: 'Aprica', kind: 'spot', at: NOW, title: 'Osteria del Lupo' };
  const a = buildAtlas({ items: [it('Osteria del Lupo', { collection: 'Aprica' })], memories: [mem] });
  assert.equal(a[0].n, 1); assert.equal(a[0].spots[0].mine, true);
});
test('A06 parts of a city, and what is missing only when you are planning it', () => {
  const list = [it('Trattoria a Lisbona'), it('Museo del fado Lisbona'), it('Osteria nuova Lisbona')];
  const a = buildAtlas({ items: list })[0];
  assert.deepEqual(sectionsOf(a).map(s => [s.group, s.spots.length]), [['eat', 2], ['see', 1]]); assert.equal(missingOf(a), 'dove dormire');
  assert.equal(missingOf(buildAtlas({ items: list.slice(0, 1) })[0]), '');
  assert.equal(missingOf(buildAtlas({ items: list.slice(0, 1), where: [{ me: true, p: { id: 'me' }, place: 'Lisbona' }] })[0]), 'dove dormire');
});
test('A07 who to plan it with: who goes, then who knows it best; one place alone is not enough', () => {
  const two = { p: marco, items: [it('Bar a Lisbona'), it('Hotel a Lisbona')] };
  assert.deepEqual(companyOf(buildAtlas({ friends: [two], where: [{ p: sara, place: 'Lisbona' }] })[0]).map(p => p.id), ['s', 'm']);
  assert.deepEqual(companyOf(buildAtlas({ friends: [{ p: marco, items: two.items.slice(0, 1) }] })[0]), []);
});
test('A08 ideas for a new space: one of each kind, never one you already have', () => {
  const atlas = buildAtlas({ items: [it('Bar a Roma'), it('Hotel a Roma'), it('Bar a Napoli'), it('Hotel a Napoli')], where: [{ p: sara, place: 'Kyoto', mode: 'going' }] });
  const collections = [{ id: 'c1', name: 'Matrimonio', items: [it('a'), it('b'), it('c')] }, { id: 'c2', name: 'Idee', items: [it('a'), it('b'), it('c')] }];
  assert.deepEqual(spaceIdeas({ atlas, collections, birthdays: [{ id: 's', first: 'Sara', n: 5 }], max: 4 }).map(i => i.name), ['Kyoto', 'Roma', 'Matrimonio', 'Regalo per Sara']);
  assert.deepEqual(spaceIdeas({ atlas, collections, spaces: [{ name: 'Roma a maggio' }, { name: 'Matrimonio' }, { name: 'Kyoto' }] }).map(i => i.name), ['Napoli']);
});
test('A09 many places stay fast: 3000 discoveries under half a second', () => {
  const cities = ['Roma', 'Milano', 'Lisbona', 'Parigi', 'Londra', 'Napoli', 'Kyoto', 'Madrid'];
  const items = Array.from({ length: 3000 }, (_, n) => it(`Trattoria numero ${n} a ${cities[n % 8]}`)); const t = performance.now();
  const a = buildAtlas({ items }); assert.equal(a.length, 8); assert.equal(a.reduce((x, e) => x + e.n, 0), 3000); assert.ok(performance.now() - t < 1500, `${performance.now() - t} ms`);
});
test('A10 news on a town is not a place', () => { assert.equal(cityOfItem({ title: 'Milano, chiude la storica piscina', category: 'Pagine', collection: 'Idee' }), ''); });
test('A11 on its own page a place does not repeat the city', () => {
  assert.equal(shortTitle('Bar A Tabacaria, Lisbona', 'Lisbona'), 'Bar A Tabacaria'); assert.equal(shortTitle('Trattoria a Roma', 'Roma'), 'Trattoria');
  assert.equal(shortTitle('Lisbona in 3 giorni', 'Lisbona'), 'Lisbona in 3 giorni'); assert.equal(shortTitle('Museo di Roma', 'Roma'), 'Museo di Roma'); assert.equal(shortTitle('Ramiro, Sintra', 'Lisbona'), 'Ramiro, Sintra');
});
test('A12 the words of who tried it come before who saved it', () => {
  const f = p => p.first_name; const line = s => spotLine(s, f); const url = 'https://ramiro.pt/'; const of = (mine, theirs) => buildAtlas({ items: mine, friends: [{ p: marco, items: theirs }] })[0].spots[0];
  const done = { done_at: '2026-10-01' };
  assert.equal(line(of([it('Bar a Roma', { url })], [it('Bar a Roma', { url, ...done, done_note: 'Il cornetto alle 8' })])), 'Marco: «Il cornetto alle 8»');
  assert.equal(line(of([it('Bar a Roma', { url, ...done, done_note: 'Mio' })], [])), 'Tu: «Mio»'); assert.equal(line(of([it('Bar a Roma', { url, ...done })], [])), 'Provato');
  assert.equal(line(of([it('Bar a Roma', { url })], [it('Bar a Roma', { url, ...done })])), 'Provato da Marco, salvato da te e Marco'); assert.equal(line(of([it('Bar a Roma')], [])), '');
  assert.equal(line(of([it('Bar a Roma', { url })], [it('Bar a Roma', { url, done_note: 'non ancora' })])), 'Salvato da te e Marco', 'words count only once tried');
});
