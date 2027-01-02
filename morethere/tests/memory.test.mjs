// What stays in mind: the curve against what was measured on people, the cues, the days kept on the phone, the small test.
import test from 'node:test';
import assert from 'node:assert/strict';
import { recall, stronger, again, seen, holds, bestDay, dayNo, marksOf, addMark, traceOf, fadingOf, cuesOf, momentOf, yourWords, garden, fourOf } from '../src/lib/memory.js';
import { forgetAccount } from '../src/lib/library.js';

const D = 864e5, NOW = new Date(2027, 0, 2, 12).getTime(); const it = (o = {}) => ({ id: 'a', title: 'Una cosa', url: 'https://e.it/1', note: '', category: 'Pagine', created: NOW - 40 * D, ...o });

test('the curve falls fast and then slowly, and never to nothing', () => {
  assert.equal(recall(0, 3), 1); assert.ok(Math.abs(recall(3.173, 3.173) - 0.9) < 1e-9, '90% after as many days as its firmness'); const v = [0, 1, 7, 30, 90, 365].map(t => recall(t, 3.173)); for (let k = 1; k < v.length; k++) assert.ok(v[k] < v[k - 1]); assert.ok(v[1] - v[2] > 5 * ((v[4] - v[5]) / 275) * 6, 'the first week costs more than any later one'); assert.ok(v[5] > 0.1); assert.ok(Math.abs(recall(holds(10), 10) - 0.7) < 1e-9);
});

test('the best day to see it again is close to what Cepeda and others measured on 1,350 people', () => {
  const best = later => { let b = [0, 0]; for (let d = 1; d <= 200; d++) { const R = recall(d, 3.173); const v = R * recall(later, stronger(3.173, R)) + (1 - R) * recall(later, again(3.173, R)); if (v > b[1]) b = [d, v]; } return b[0]; };
  const ours = [7, 35, 70, 350].map(best), theirs = [1, 11, 21, 21]; assert.deepEqual(ours, [...ours].sort((a, b) => a - b), 'the longer you want to keep it, the later'); ours.forEach((d, k) => assert.ok(Math.abs(d - theirs[k]) <= 9, `${d} against ${theirs[k]}`)); assert.equal(bestDay(3.173), 11);
});

test('seen again near the end of its life it gains more; forgotten, it starts low; each return waits longer', () => {
  const S = 5; assert.ok(stronger(S, 0.5) > stronger(S, 0.9) && stronger(S, 0.9) > S); assert.ok(again(S, 0.5) <= S); assert.ok(seen(S, 0.6) < stronger(S, 0.6) && seen(S, 0.6) >= S, 'a look counts less than remembering');
  let log = {}, t = NOW - 2000 * D; const x = it({ created: t }); const gaps = []; for (let k = 0; k < 5; k++) { const g = bestDay(traceOf(x, marksOf(log, 'a'), t).S); gaps.push(g); t += g * D; log = addMark(log, 'a', 'y', t); } assert.deepEqual(gaps, [...gaps].sort((a, b) => a - b)); assert.ok(gaps[1] > gaps[0] * 1.5, gaps.join());
});

test('one mark a day, an answer over a look, no more than 24 days and 1,500 discoveries', () => {
  const a = addMark({}, 'a', 'o', NOW); assert.deepEqual(marksOf(a, 'a'), [[dayNo(NOW), 'o']]); assert.equal(addMark(a, 'a', 'o', NOW + 36e5), a, 'twice in a day changes nothing'); const b = addMark(a, 'a', 'y', NOW + 36e5); assert.deepEqual(marksOf(b, 'a'), [[dayNo(NOW), 'y']]); assert.equal(addMark(b, 'a', 'o', NOW + 2 * 36e5), b); assert.deepEqual(marksOf(addMark(b, 'a', 'n', NOW), 'a'), [[dayNo(NOW), 'n']]);
  let l = {}; for (let k = 0; k < 40; k++) l = addMark(l, 'a', 'o', NOW + k * D); assert.equal(marksOf(l, 'a').length, 24); for (let k = 0; k < 1600; k++) l = addMark(l, `i${k}`, 'o', NOW); assert.ok(Object.keys(l).length <= 1501); assert.ok(l.i1599 && !l.a, 'the oldest go first'); assert.deepEqual(marksOf({ a: 'rotto' }, 'a'), []); assert.deepEqual(marksOf(null, 'a'), []);
  assert.equal(dayNo(new Date(2027, 0, 2, 0, 5)), dayNo(new Date(2027, 0, 2, 23, 55))); assert.equal(dayNo(new Date(2027, 2, 29, 12)) - dayNo(new Date(2027, 2, 27, 12)), 2, 'across the change of hour');
});

test('the life of a discovery: saved today, opened today, opened long ago', () => {
  const fresh = traceOf(it({ created: NOW - 36e5 }), [], NOW, true); assert.deepEqual([fresh.turns.length, Math.round(fresh.left * 100)], [0, 100]); const old = traceOf(it(), [], NOW); assert.ok(old.left > 0.45 && old.left < 0.55, String(old.left)); const today = traceOf(it(), [], NOW, true); assert.equal(today.left, 1); assert.equal(today.before, old.left); assert.equal(today.turns.length, 1);
  const both = traceOf(it(), marksOf(addMark({}, 'a', 'o', NOW), 'a'), NOW, true); assert.equal(both.turns.length, 1, 'the mark of today and the page open now are one'); assert.ok(Math.abs(both.before - old.left) < 0.01); const twice = traceOf(it(), [[dayNo(NOW - 20 * D), 'o']], NOW); assert.ok(twice.left > old.left); assert.ok(twice.at(NOW - 21 * D) < twice.at(NOW - 19 * D), 'the curve goes back up'); assert.equal(twice.at(NOW - 90 * D), 0);
});

test('what the screen says: a day, and what it is worth; never more than an estimate', () => {
  const f = fadingOf(it({ created: NOW - 36e5 }), [], NOW); assert.equal(f.best, 11); const c = f.pick(f.best); assert.deepEqual([c.strong, c.small], ['13 gennaio', 'Se la rivedi quel giorno, resta fino ad aprile']); assert.equal(f.pick(2).small, 'Un po’ presto: è ancora fresca'); assert.match(f.pick(40).small, /^Un po’ tardi: ne resterà circa il \d\d%$/); assert.ok(f.value(30, c) > f.base(30)); assert.equal(f.value(5, c), f.base(5)); assert.ok(f.span >= 44 && f.span <= 420);
  for (const a of [0, 1, 3, 30, 300, 3000]) { const q = fadingOf(it({ created: NOW - a * D }), [], NOW); assert.ok(q.best >= 1 && q.best < q.span, String(a)); assert.match(q.pick(q.best).small, /^Se la rivedi quel giorno, resta (fino|per)/); }
});

test('the cues: what is there, and what is missing with what it would add', () => {
  const full = cuesOf(it({ image_path: 'p', note: '• Un punto della pagina\nPerché ti interessa: niente\nCi siamo stati con nonna', created: new Date(2026, 11, 19, 21, 40).getTime() }), { place: 'Como', who: { name: 'Marco', gave: true }, feel: { label: 'Lo adoro' }, now: NOW });
  assert.deepEqual(full.map(c => [c.k, c.on, c.strong]), [['image', true, 'La sua immagine'], ['place', true, 'Como'], ['when', true, 'Sabato sera, 19 dicembre'], ['who', true, 'Marco'], ['words', true, '«Ci siamo stati con nonna»'], ['feel', true, 'Lo adoro']]);
  const bare = cuesOf(it({ note: '• Solo la pagina' }), { now: NOW }); assert.deepEqual(bare.map(c => [c.k, c.on]), [['image', false], ['when', true], ['who', false], ['words', false], ['feel', false]], 'an article without a place does not ask for one'); assert.equal(cuesOf(it({ category: 'Luoghi' }), { now: NOW }).find(c => c.k === 'place').on, false);
  assert.equal(yourWords({ title: 'Comprare il pane', url: '', note: '' }), 'Comprare il pane', 'a note is your words'); assert.equal(yourWords({ title: 'Il terrazzo di nonna', url: '', image_path: 'p' }), 'Il terrazzo di nonna', 'with a photo too'); assert.equal(yourWords({ title: 'Foto del 12 agosto 2024', url: '', image_path: 'p' }), '', 'a title the app gave'); assert.equal(yourWords({ title: 'Da un amico', url: '' }, true), ''); assert.equal(yourWords({ title: 'T', url: 'x', done_note: 'buonissimo' }), 'buonissimo'); assert.equal(cuesOf(it({ memory_date: '2024-08-12' }), { now: NOW }).find(c => c.k === 'when').strong, '12 agosto 2024'); assert.equal(momentOf(new Date(2027, 0, 1, 2).getTime(), NOW), 'Venerdì notte, 1º gennaio');
});

test('with the account gone, nothing of it stays on the phone; other accounts keep theirs', () => {
  const m = new Map([['mt.memory:u1', '{}'], ['mt.facts:u1', '{}'], ['mt.memory:u2', '{}'], ['mt.focus', 'x'], ['mt.trips.u1', '1']]); const storage = { get length() { return m.size; }, key: k => { const all = [...m.keys()]; return (m.size % 2 ? all : all.reverse())[k] ?? null; }, removeItem: k => m.delete(k) }; // a browser may reorder them
  forgetAccount(storage, ''); assert.equal(m.size, 5); forgetAccount(storage, 'u1'); assert.deepEqual([...m.keys()].sort(), ['mt.focus', 'mt.memory:u2']);
});

test('all together: the firmest first; four to try, about to fade, from different collections', () => {
  const list = Array.from({ length: 30 }, (_, k) => it({ id: `i${k}`, title: `Cosa numero ${k}`, created: NOW - (k + 1) * 9 * D, collection: k % 2 ? 'Casa' : 'Cucina', image_path: k % 3 ? null : 'p' })); const rows = garden(list, {}, NOW); assert.ok(rows.every((r, k) => !k || r.left <= rows[k - 1].left)); const four = fourOf(rows, NOW); assert.equal(four.length, 4); assert.equal(new Set(four.map(i => i.id)).size, 4); assert.equal(four.filter(i => i.collection === 'Casa').length, 2);
  let log = {}; for (const i of four) log = addMark(log, i.id, 'y', NOW); const next = fourOf(garden(list, log, NOW), NOW); assert.ok(next.every(i => !four.some(x => x.id === i.id)), 'not the ones just answered'); assert.equal(fourOf(garden([it({ created: NOW - 36e5 }), it({ title: 'https://e.it/x' })], {}, NOW), NOW).length, 0);
  const many = Array.from({ length: 5000 }, (_, k) => it({ id: `m${k}`, created: NOW - k * D / 5 })); const t = performance.now(); garden(many, {}, NOW); assert.ok(performance.now() - t < 400);
});
