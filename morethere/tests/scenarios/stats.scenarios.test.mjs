// S01–S07: the profile Dashboard (src/lib/stats.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import { savesByWeek, rhythm, topCollections, kinds, closest, destinations, spending, headline, paceLabel } from '../../src/lib/stats.js';

const NOW = new Date(2026, 11, 25, 12).getTime(); // Friday
const at = (daysAgo) => NOW - daysAgo * 864e5;

test('S01 scoperte per settimana: 12 settimane, la più vecchia prima, lunedì come inizio', () => {
  const w = savesByWeek([{ created: at(0) }, { created: at(1) }, { created: at(8) }, { created: at(200) }, {}], { now: NOW });
  assert.equal(w.length, 12);
  assert.deepEqual(w.slice(-2).map(x => x.count), [1, 2]);
  assert.equal(new Date(w[11].start).getDay(), 1);
  assert.equal(w.reduce((s, x) => s + x.count, 0), 3, 'older than 12 weeks and undated are out');
});
test('S02 ritmo della settimana', () => {
  const r = rhythm([{ created: at(0) }, { created: at(7) }, { created: at(1) }]);
  assert.equal(r.find(d => d.label === 'Ven').count, 2);
  assert.equal(r.find(d => d.label === 'Gio').count, 1);
});
test('S03 raccolte più piene e tipi di scoperta', () => {
  const items = [{ collection: 'Viaggi', url: 'https://a' }, { collection: 'Viaggi', image_path: 'x' }, { collection: 'Cibo' }, { collection: '' }];
  assert.deepEqual(topCollections(items).map(c => [c.label, c.count]), [['Viaggi', 2], ['Cibo', 1]]);
  assert.deepEqual(kinds(items).map(k => k.count), [1, 1, 2]);
});
test('S04 con chi ti scambi di più: messaggi nei due sensi e scoperte mandate o ricevute', () => {
  const r = closest({ me: 'me', friends: [{ id: 'a', name: 'Ada' }, { id: 'b', name: 'Bea' }, { id: 'c', name: 'Cris' }],
    messages: [{ sender_id: 'me', recipient_id: 'a' }, { sender_id: 'a', recipient_id: 'me' }, { sender_id: 'b', recipient_id: 'me' }, { sender_id: 'x', recipient_id: 'me' }],
    thoughts: { sent: [{ recipient_id: 'b' }, { recipient_id: 'b' }], received: [{ sender_id: 'a' }] } });
  assert.deepEqual(r.map(x => [x.label, x.count]), [['Ada', 3], ['Bea', 3]].sort((p, q) => q[1] - p[1] || p[0].localeCompare(q[0])));
  assert.ok(!r.some(x => x.label === 'Cris'), 'no exchange, not listed');
});
test('S05 mete: città nominate in titoli e raccolte, dove sei o vai per prima', () => {
  const items = [{ title: 'Weekend a Lisbona' }, { title: 'Pastéis', collection: 'Lisbona 2027' }, { title: 'Sushi a Tokyo' }, { title: 'Romantico e bello' }];
  assert.deepEqual(destinations(items).map(d => [d.label, d.count]), [['Lisbona', 2], ['Tokyo', 1]]);
  const g = destinations(items, { going: { place: 'Tokyo, Giappone', mode: 'going' } });
  assert.deepEqual([g[0].label, g[0].now], ['Tokyo', 'Ci vai']);
  assert.ok(!destinations([{ title: 'Romantico e bello' }]).length, '«Roma» inside a word is not Rome');
});
test('S06 spese nei tuoi spazi: totale e quanto hai pagato tu, in euro', () => {
  const s = spending([{ world_id: 'w1', paid_by: 'me', amount_cents: 2550 }, { world_id: 'w1', paid_by: 'a', amount_cents: 1000 }, { world_id: 'w2', paid_by: 'a', amount_cents: 500 }, { world_id: 'zz', paid_by: 'me', amount_cents: 9 }],
    { me: 'me', spaces: [{ id: 'w1', name: 'Japan 2027' }, { id: 'w2', name: 'Cena' }] });
  assert.deepEqual(s.map(x => [x.label, x.count, x.mine]), [['Japan 2027', 35.5, 25.5], ['Cena', 5, 0]]);
});
test('S07 numeri in evidenza e ritmo a parole', () => {
  const h = headline({ items: [{ created: at(1), done_at: 'x' }, { created: at(40) }], collections: [1, 2], friends: [1], spaces: [], now: NOW });
  assert.deepEqual(h, { saved: 2, month: 1, tried: 1, collections: 2, friends: 1, spaces: 0 });
  assert.equal(paceLabel(Array(12).fill({ count: 2 })), '2 a settimana in media');
  assert.equal(paceLabel(Array(12).fill({ count: 0 })), 'Nessuna scoperta nelle ultime settimane');
  assert.equal(paceLabel([{ count: 3 }, ...Array(11).fill({ count: 0 })]), 'una ogni 28 giorni in media');
});
test('S08 curva della memoria: il totale cresce settimana dopo settimana, partendo da quelle più vecchie', async () => {
  const { growth, countByWeek } = await import('../../src/lib/stats.js');
  const g = growth([{ created: at(200) }, { created: at(8) }, { created: at(0) }, { created: at(1) }], { now: NOW });
  assert.deepEqual(g.slice(-3).map(w => w.count), [1, 2, 4]);
  assert.equal(g[0].count, 1, 'the old one is already counted');
  assert.equal(countByWeek([new Date(NOW).toISOString(), at(1), at(100)], { now: NOW }).at(-1).count, 2);
});
test('S09 le tue fonti: social, giornali col loro nome, altri siti dal dominio, foto e idee; il resto in «Altri»', async () => {
  const { siteOf, topSources } = await import('../../src/lib/stats.js');
  assert.equal(siteOf({ url: 'https://www.instagram.com/p/abc' }), 'Instagram');
  assert.equal(siteOf({ url: 'https://www.corriere.it/cronache/x.html' }), 'Corriere della Sera');
  assert.equal(siteOf({ url: 'https://ricette.giallozafferano.it/Tiramisu.html' }), 'Giallozafferano');
  assert.equal(siteOf({ url: 'https://www.bbc.co.uk/news/1' }), 'BBC');
  assert.equal(siteOf({ url: 'https://shop.example.co.uk/x' }), 'Example');
  assert.equal(siteOf({ image_path: 'a.jpg' }), 'Foto');
  assert.equal(siteOf({ title: 'idea' }), 'Idee');
  const items = [...Array(5)].map(() => ({ url: 'https://instagram.com/p/1' })).concat([{ url: 'https://a.it' }, { url: 'https://b.it' }, { url: 'https://c.it' }, { url: 'https://d.it' }, { url: 'https://e.it' }, { url: 'https://f.it' }]);
  const t = topSources(items);
  assert.equal(t.length, 6); assert.deepEqual([t[0].label, t[0].count], ['Instagram', 5]); assert.deepEqual([t[5].label, t[5].count], ['Altri 2 siti', 2]);
});

test('S10 desideri: wishes and things to buy, by kind, shops and prices', async () => {
  const { wishes, priceOf, shopOf } = await import('../../src/lib/stats.js');
  assert.equal(priceOf('Giacca 129,90 €'), 129.9); assert.equal(priceOf('€ 1.299'), 1299); assert.equal(priceOf('Nel 2024'), 0);
  assert.equal(shopOf('https://www.amazon.it/dp/x'), 'Amazon'); assert.equal(shopOf('https://www.corriere.it/x'), '');
  const w = wishes([{ title: 'Divano in velluto', url: 'https://www.westwing.it/x', wish: true }, { title: 'Sneaker bianche 89 €', url: 'https://www.zalando.it/y' }, { title: 'Lisbona, i quartieri' }]);
  assert.equal(w.total, 2, 'a travel article is not a thing to buy'); assert.equal(w.wishes, 1); assert.equal(w.value, 89);
  assert.deepEqual(w.cats.map(c => c.label).sort(), ['Abbigliamento', 'Arredamento']);
});
