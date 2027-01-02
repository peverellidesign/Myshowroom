// The drawings on a discovery's page: only what is certain, and nothing when nothing is.
import test from 'node:test';
import assert from 'node:assert/strict';
import { insightOf, figureOf, groupOf, seats, citiesOf, whereIs } from '../src/lib/insight.js';
import { landDots } from '../src/lib/landDots.js';
import { smooth } from '../src/lib/curve.js';

const NOW = Date.parse('2027-01-02T12:00:00+01:00'); const D = 864e5; let k = 0;
const mk = (title, o = {}) => ({ id: `i${++k}`, title, note: '', url: `https://e.it/${k}`, created: NOW - (o.ago ?? 10) * D, ...o });
const fig = (line, title = 'Un articolo') => figureOf({ title, note: `• ${line}` }, NOW);

test('a figure of the article: parts of a whole, growth and falls, ratings, days to come, years', () => {
  assert.deepEqual((({ kind, on, total, strong, small }) => ({ kind, on, total, strong, small }))(fig('Il 37% degli italiani ha cenato fuori a Natale')), { kind: 'share', on: 37, total: 100, strong: '37%', small: 'degli italiani ha cenato fuori a Natale' });
  assert.deepEqual([fig('Tre anni dopo, 7 italiani su 10 leggono').on, fig('7 italiani su 10 leggono').total], [7, 10]);
  assert.deepEqual([fig('I ricavi crescono del 30%').total, fig('I ricavi crescono del 30%').on, fig('Ricavi +30%').strong], [130, 100, '+30%']);
  assert.deepEqual([fig('Le vendite calano del 12,5%').on, fig('Le vendite calano del 12,5%').strong], [88, '−12,5%']);
  assert.deepEqual([fig('La quota passa da 12 a 18 milioni').total, fig('La quota passa da 12 a 18 milioni').strong], [150, 'Da 12 a 18 milioni']);
  assert.deepEqual([fig('Valutazione 4,6/5 (1200 recensioni)').on, fig('Valutazione 4,6/5 (1200 recensioni)').strong, fig('Valutazione 4,6/5 (1200 recensioni)').small], [46, '4,6 su 5', 'Da 1200 recensioni']);
  assert.deepEqual([fig('Quando: 20 gennaio 2027, ore 21').total, fig('Quando: 20 gennaio 2027, ore 21').strong], [18, 'Tra 18 giorni']);
  assert.deepEqual([fig('Crescono del 5% gli affitti ma calano del 3% le vendite').strong, fig('Crescono del 5% gli affitti ma calano del 3% le vendite').small], ['+5%', 'Crescono del 5% gli affitti'], 'each number with its own words');
  const y = fig('Dal 1962 la Trattoria da Mario serve a Milano'); assert.deepEqual([y.kind, y.total, y.strong, y.small, y.marks], ['years', 66, '1962', '65 anni fa', [0]]);
});

test('a number that could mean something else draws nothing', () => {
  for (const l of ['Sconto del 30% sui mobili', 'Mutui: tasso al 3% dei principali istituti', 'Apre dalle 9 alle 18', 'Dal 3 al 20 marzo in piazza', 'Da 20 a 30 euro a persona', 'Prezzo: 45 €', 'Ricavi per 57 miliardi di dollari', 'Voto 8 su 10 dalla critica', 'Quando: 12 marzo 2025', 'Nel 2026 arriva il nuovo modello', 'Una sala da 1500 posti', 'Il 20% in più o in meno non cambia'])
    assert.equal(fig(l), null, l);
  assert.equal(figureOf({ title: 'Nota', note: 'ho speso il 37% del budget nel 1980' }, NOW), null, 'your own words are not the article');
});

test('what it goes with: the place, then your collection, then a clear theme; loose collections say nothing', () => {
  const lis = [mk('Taberna das Flores, Lisbona', { category: 'Luoghi' }), mk('Pastéis de Belém a Lisbona', { category: 'Luoghi' }), mk('Miradouro a Lisbona', { category: 'Luoghi', collection: 'Viaggi' }), mk('La lampada di Gae Aulenti', { collection: 'Design' }), mk('Un divano anni Cinquanta', { collection: 'Design' }), mk('Una sedia', { collection: 'Design' }), mk('Due righe', { collection: 'Idee' }), mk('Altre righe', { collection: 'Idee' }), mk('Ancora', { collection: 'Idee' })];
  assert.deepEqual([groupOf(lis[2], lis).kind, groupOf(lis[2], lis).label], ['place', 'Lisbona']); assert.equal(groupOf(lis[3], lis).label, 'Design'); assert.equal(groupOf(lis[6], lis), null);
  assert.equal(whereIs(mk('La Roma vince il derby in Serie A')), '', 'a team is not a city'); assert.equal(whereIs(mk('Le botteghe di Como riaprono')), 'Como');
  assert.deepEqual([...citiesOf(lis)], [['Lisbona', 3]]);
});

test('the whole picture: every discovery a dot, the near ones lit, the curve and the friends only when there is something', () => {
  const items = [mk('Taberna das Flores, Lisbona', { category: 'Luoghi', ago: 90 }), mk('Pastéis de Belém a Lisbona', { category: 'Luoghi', ago: 60 }), mk('Miradouro a Lisbona', { category: 'Luoghi', ago: 30 }), mk('Alfama a Lisbona', { category: 'Luoghi', ago: 2 }), mk('Ricetta', { ago: 100 }), mk('Una poltrona', { ago: 5 }), mk('Un disco', { ago: 1 })];
  const friends = [{ p: { id: 'm' }, items: [mk('Time Out Market, Lisbona', { category: 'Luoghi' }), mk('LX Factory Lisbona', { category: 'Luoghi' }), mk('Uno skate')] }, { p: { id: 'z' }, items: [mk('Una giacca')] }];
  const r = insightOf(items[2], { items, friends, now: NOW });
  assert.deepEqual([r.memory.total, r.memory.n, r.memory.list.filter(x => x.on).length, r.memory.list.filter(x => x.me).length], [7, 3, 4, 1]); assert.equal(r.memory.list[0].item.title, 'Ricetta', 'the oldest in the centre');
  assert.deepEqual([r.time.rows.map(x => x.n), r.time.rows.find(x => x.me).n], [[1, 2, 3, 4], 3]); assert.deepEqual([r.circle.you, r.circle.friends.map(f => [f.p.id, f.n])], [4, [['m', 2]]]); assert.equal(r.place, 'Lisbona'); assert.equal(r.figure, null);
  const few = insightOf(items[4], { items: items.slice(3, 6), now: NOW }); assert.deepEqual([few.memory, few.time, few.circle, few.figure, few.place], [null, null, null, null, '']);
  const many = Array.from({ length: 3000 }, (_, n) => mk(`Cosa ${n}`, { ago: 3000 - n })); const t = performance.now(); const big = insightOf(many[0], { items: many, now: NOW }); assert.equal(big.memory.total, 3000); assert.ok(big.memory.list.length <= 1201 && big.memory.list.some(x => x.me)); assert.ok(performance.now() - t < 1500, 'quick with thousands');
});

test('the shapes: seats never overlap nor leave the disc, the land is where it should be, the curve never overshoots', () => {
  for (const n of [1, 6, 52, 500]) { const s = seats(n, 112); assert.ok(s.at.every(([x, y]) => Math.hypot(x, y) <= 112.01)); let min = Infinity; for (let i = 0; i < Math.min(n, 200); i++) for (let j = i + 1; j < Math.min(n, 200); j++) min = Math.min(min, Math.hypot(s.at[i][0] - s.at[j][0], s.at[i][1] - s.at[j][1])); assert.ok(n === 1 || min > s.dot * 2, `${n}: ${min} > ${s.dot * 2}`); }
  const land = landDots(); assert.ok(land.length > 1500); const near = (lng, lat) => land.some(([x, y]) => Math.abs(x - lng) < 2 && Math.abs(y - lat) < 2); assert.ok(near(12, 43) && near(-99, 40) && near(134, -25)); assert.ok(!near(-35, 35) && !near(-150, 0));
  assert.equal(smooth([]), ''); assert.match(smooth([[0, 0], [1, 2], [2, 2]]), /^M0,0C/);
});
