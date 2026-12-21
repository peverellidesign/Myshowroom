// «Da fare»: every open question, plan, discovery and trip, and nothing that isn't.
import test from 'node:test';
import assert from 'node:assert/strict';
import { isQuestion, isPlan, sinceMyLast, openQuestion, latestPlan, groupTodos } from '../src/lib/todo.js';

const ME = 'me', BOB = 'bob';
const now = Date.parse('2026-12-21T12:00:00Z');
const at = h => new Date(now - h * 3600e3).toISOString();
const msg = (from, body, h) => ({ kind: 'msg', from, at: at(h), m: { body } });

test('questions, with or without the question mark', () => {
  for (const t of ['Ci sei stasera?', 'fammi sapere', 'Che ne dici di sabato', 'ci stai per la cena', 'Mi fai sapere quando arrivi', 'confermi tu']) assert.ok(isQuestion(t), t);
  for (const t of ['Ok perfetto', 'Arrivo alle otto', 'Grazie mille!', 'domani lavoro', '']) assert.ok(!isQuestion(t), t);
});

test('plans need a time, a date, or a meeting word next to the day', () => {
  for (const t of ['Ci vediamo alle otto', 'domani cena da me', 'sabato aperitivo?', 'il 12/1 concerto', 'Venerdì alle 21:30 al solito posto', 'prenoto per giovedì', '3 gennaio parto']) assert.ok(isPlan(t), t);
  for (const t of ['oggi sono stanco', 'domani lavoro tutto il giorno', 'che giornata oggi', 'Bella foto', 'ottimo']) assert.ok(!isPlan(t), t);
});

test('a question stays open until you answer, even if more messages follow', () => {
  const tl = [msg(ME, 'ciao', 5), msg(BOB, 'Vieni sabato?', 4), msg(BOB, 'tanto per sapere', 3), msg(BOB, 'ok a dopo', 2)];
  assert.equal(openQuestion(tl, ME).m.body, 'Vieni sabato?');
  assert.equal(sinceMyLast(tl, ME).length, 3);
  tl.push(msg(ME, 'Sì, ci sono', 1));
  assert.equal(openQuestion(tl, ME), null, 'answered');
  assert.equal(sinceMyLast(tl, ME).length, 0);
});

test('the latest open question wins, and a discovery after it does not hide it', () => {
  const tl = [msg(BOB, 'Dove andiamo?', 4), msg(BOB, 'Ti piace il sushi?', 3), { kind: 'disc', from: BOB, at: at(2), t: {} }];
  assert.equal(openQuestion(tl, ME).m.body, 'Ti piace il sushi?');
});

test('plans from the last four days only, by either of you', () => {
  assert.equal(latestPlan([msg(ME, 'ci vediamo domani alle 8', 10)], now).m.body, 'ci vediamo domani alle 8');
  assert.equal(latestPlan([msg(BOB, 'cena sabato', 24 * 5)], now), null, 'too old');
  assert.equal(latestPlan([msg(BOB, 'oggi piove', 1)], now), null, 'not a plan');
});

test('ticked rows stay away until something new happens', () => {
  const p = { id: BOB };
  const row = { key: 'qbob', p, pri: 4, at: at(1) };
  assert.equal(groupTodos([row], { qbob: { sig: row.at } }, now).length, 0, 'ticked');
  assert.equal(groupTodos([{ ...row, at: at(0.5) }], { qbob: { sig: row.at } }, now).length, 1, 'a newer message brings it back');
});

test('stale rows drop after ten days, unless they must be kept (a trip, an unanswered ask)', () => {
  const p = { id: BOB };
  assert.equal(groupTodos([{ key: 'n', p, pri: 3, at: at(24 * 11) }], {}, now).length, 0);
  assert.equal(groupTodos([{ key: 'g', p, pri: 2, at: at(24 * 20), keep: true }], {}, now).length, 1);
  assert.equal(groupTodos([{ key: 'bday', p, pri: 4, at: '' }], {}, now).length, 1, 'no date: never stale');
});

test('one row per person or space; the most urgent leads, the rest ride along', () => {
  const bob = { id: BOB }, ann = { id: 'ann' }, w = { id: 'w1' };
  const list = groupTodos([
    { key: 'n-bob', p: bob, pri: 3, at: at(1) }, { key: 'q-bob', p: bob, pri: 4.5, at: at(2) },
    { key: 'n-ann', p: ann, pri: 3, at: at(3) }, { key: 'w1', space: w, pri: 3.8, at: at(4) },
  ], {}, now);
  assert.deepEqual(list.map(x => x.key), ['q-bob', 'w1', 'n-ann']);
  assert.deepEqual(list[0].more.map(x => x.key), ['n-bob']);
});
