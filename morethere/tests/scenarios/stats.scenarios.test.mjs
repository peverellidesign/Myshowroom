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
